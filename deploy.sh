#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="${APP_DIR}/.env.deploy"
RUNTIME_DIR="${APP_DIR}/.hutao-runtime"
PID_FILE="${RUNTIME_DIR}/server.pid"
LOG_FILE="${RUNTIME_DIR}/server.log"
LOCK_HASH_FILE="${RUNTIME_DIR}/lock.sha256"
SERVICE_NAME="hutao-wallet"

info()  { printf '\033[1;34m[HuTao]\033[0m %s\n' "$*"; }
ok()    { printf '\033[1;32m[HuTao]\033[0m %s\n' "$*"; }
warn()  { printf '\033[1;33m[HuTao]\033[0m %s\n' "$*"; }
fail()  { printf '\033[1;31m[HuTao]\033[0m %s\n' "$*" >&2; exit 1; }

print_help() {
  cat <<'EOF'
HuTao Wallet 一键更新与运维脚本（适用于内网主机 / 宝塔面板 / 裸机）

用法:
  ./deploy.sh [目标分支或Tag] [选项]

常用示例:
  ./deploy.sh                  拉取最新代码、按需装依赖、构建、重启并检查健康状态
  ./deploy.sh v0.1.0           切换到指定发布标签 v0.1.0 并构建重启
  ./deploy.sh --no-pull        不拉取 Git，仅就地构建并重启
  ./deploy.sh --force-install  强制重新执行 npm ci 后构建并重启
  ./deploy.sh --restart        仅重启服务
  ./deploy.sh --stop           停止服务
  ./deploy.sh --status         查看服务运行状态与访问地址
  ./deploy.sh --logs           查看最近 80 行运行日志
  ./deploy.sh -h | --help      显示帮助信息

配置文件:
  项目目录下的 .env.deploy（由 ./install.sh 自动生成，可按需编辑）
EOF
}

load_env() {
  if [[ -f "$ENV_FILE" ]]; then
    set -a
    # shellcheck disable=SC1090
    source "$ENV_FILE"
    set +a
  fi

  HUTAO_API_HOST="${HUTAO_API_HOST:-0.0.0.0}"
  HUTAO_API_PORT="${HUTAO_API_PORT:-3000}"
  HUTAO_DB_PATH="${HUTAO_DB_PATH:-${APP_DIR}/server/data/hutao.sqlite}"
  HUTAO_SERVICE_MANAGER="${HUTAO_SERVICE_MANAGER:-nohup}"
  HUTAO_NODE_BIN="${HUTAO_NODE_BIN:-}"
  export HUTAO_API_HOST HUTAO_API_PORT HUTAO_DB_PATH HUTAO_SERVICE_MANAGER HUTAO_NODE_BIN
}

node_major_version() {
  local bin="$1"
  [[ -x "$bin" ]] || return 1
  local ver
  ver="$("$bin" -v 2>/dev/null || true)"
  ver="${ver#v}"
  local major="${ver%%.*}"
  [[ "$major" =~ ^[0-9]+$ ]] || return 1
  printf '%s' "$major"
}

detect_node_bin() {
  local candidates=()
  if [[ -n "${HUTAO_NODE_BIN:-}" ]]; then
    candidates+=("$HUTAO_NODE_BIN")
  fi
  if command -v node >/dev/null 2>&1; then
    candidates+=("$(command -v node)")
  fi

  local dir
  for dir in \
    /www/server/nodejs/v*/bin \
    /www/server/nvm/versions/node/v*/bin \
    "${HOME}/.nvm/versions/node"/v*/bin
  do
    [[ -x "${dir}/node" ]] && candidates+=("${dir}/node")
  done
  candidates+=(/usr/local/bin/node /opt/homebrew/bin/node)

  local best_bin="" best_ver=""
  local cand major ver
  for cand in "${candidates[@]}"; do
    major="$(node_major_version "$cand" || true)"
    if [[ -n "$major" && "$major" -ge 24 ]]; then
      ver="$("$cand" -v 2>/dev/null | sed 's/^v//')"
      if [[ -z "$best_bin" ]] || [[ "$(printf '%s\n%s\n' "$best_ver" "$ver" | sort -V | tail -n1)" == "$ver" ]]; then
        best_bin="$cand"
        best_ver="$ver"
      fi
    fi
  done

  if [[ -z "$best_bin" ]]; then
    if [[ -d /www/server/panel ]]; then
      fail "未找到 Node.js >= 24。请在宝塔面板「网站 → Node 项目 → Node 版本管理器」中安装 Node 24 后重试。"
    fi
    fail "未找到 Node.js >= 24。请先安装 Node.js 24（例如执行 nvm install 24）后重试。"
  fi

  HUTAO_NODE_BIN="$best_bin"
  export HUTAO_NODE_BIN
  export PATH="$(dirname "$HUTAO_NODE_BIN"):${PATH}"
}

calc_sha256() {
  local file="$1"
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$file" | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$file" | awk '{print $1}'
  else
    "$HUTAO_NODE_BIN" -e "const fs=require('fs'),c=require('crypto');console.log(c.createHash('sha256').update(fs.readFileSync(process.argv[1])).digest('hex'))" "$file"
  fi
}

detect_lan_ip() {
  local ip=""
  if command -v ip >/dev/null 2>&1; then
    ip="$(ip route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="src"){print $(i+1); exit}}' || true)"
  fi
  if [[ -z "$ip" ]] && command -v hostname >/dev/null 2>&1; then
    ip="$(hostname -I 2>/dev/null | awk '{print $1}' || true)"
  fi
  if [[ -z "$ip" ]] && command -v ipconfig >/dev/null 2>&1; then
    ip="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
  fi
  printf '%s' "$ip"
}

run_as_root() {
  if [[ "$(id -u)" -eq 0 ]]; then
    "$@"
  elif command -v sudo >/dev/null 2>&1; then
    sudo "$@"
  else
    fail "执行 $* 需要 root 或 sudo 权限。"
  fi
}

pull_code() {
  local target_ref="${1:-}"
  cd "$APP_DIR"

  if [[ ! -d .git ]]; then
    warn "当前目录不是 Git 仓库，跳过代码拉取。"
    return
  fi

  if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
    fail "检测到工作区存在未提交的本地修改，请先处理（git status）或使用 --no-pull 跳过拉取。"
  fi

  info "正在同步远程仓库代码..."
  git fetch origin --tags --prune

  if [[ -n "$target_ref" ]]; then
    info "切换到目标版本：${target_ref}"
    if git rev-parse -q --verify "refs/tags/${target_ref}" >/dev/null; then
      git checkout --detach "refs/tags/${target_ref}"
    elif git rev-parse -q --verify "refs/remotes/origin/${target_ref}" >/dev/null; then
      git checkout -B "$target_ref" "origin/${target_ref}"
    else
      git checkout "$target_ref"
    fi
  else
    local branch
    branch="$(git symbolic-ref --short -q HEAD || true)"
    if [[ -n "$branch" ]]; then
      git pull --ff-only origin "$branch"
    else
      warn "当前处于 detached HEAD 状态；如需升级请传入分支或标签名，例如 ./deploy.sh master 或 ./deploy.sh v0.1.0"
    fi
  fi
}

install_deps_and_build() {
  local force_install="${1:-0}"
  cd "$APP_DIR"
  mkdir -p "$RUNTIME_DIR"

  local lock_hash="" prev_hash=""
  if [[ -f package-lock.json ]]; then
    lock_hash="$(calc_sha256 package-lock.json)"
  fi
  if [[ -f "$LOCK_HASH_FILE" ]]; then
    prev_hash="$(cat "$LOCK_HASH_FILE" || true)"
  fi

  if [[ "$force_install" == "1" || ! -d node_modules || ! -d server/node_modules || -z "$lock_hash" || "$lock_hash" != "$prev_hash" ]]; then
    info "正在安装依赖（Node $("$HUTAO_NODE_BIN" -v)）..."
    npm ci
    if [[ -n "$lock_hash" ]]; then
      printf '%s\n' "$lock_hash" >"$LOCK_HASH_FILE"
    fi
  else
    info "package-lock.json 未变化，跳过 npm ci（如需强制重装可加 --force-install）"
  fi

  info "正在构建前端与后端生产产物..."
  npm run build
}

write_systemd_unit() {
  local unit_file="/etc/systemd/system/${SERVICE_NAME}.service"
  local run_user="${HUTAO_RUN_USER:-$(id -un)}"
  local run_group="${HUTAO_RUN_GROUP:-$(id -gn)}"
  local tmp_unit
  tmp_unit="$(mktemp)"

  cat >"$tmp_unit" <<EOF
[Unit]
Description=HuTao Wallet Personal Finance Server
After=network.target

[Service]
Type=simple
User=${run_user}
Group=${run_group}
WorkingDirectory=${APP_DIR}
EnvironmentFile=-${ENV_FILE}
Environment=NODE_ENV=production
ExecStart=${HUTAO_NODE_BIN} ${APP_DIR}/server/dist/index.js
KillMode=process
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

  run_as_root cp "$tmp_unit" "$unit_file"
  rm -f "$tmp_unit"
  run_as_root systemctl daemon-reload
  run_as_root systemctl enable "$SERVICE_NAME" >/dev/null
}

stop_service() {
  case "$HUTAO_SERVICE_MANAGER" in
    systemd)
      run_as_root systemctl stop "$SERVICE_NAME" || true
      ok "已停止 systemd 服务 ${SERVICE_NAME}"
      ;;
    pm2)
      if command -v pm2 >/dev/null 2>&1; then
        pm2 stop "$SERVICE_NAME" >/dev/null 2>&1 || true
        ok "已停止 PM2 服务 ${SERVICE_NAME}"
      fi
      ;;
    bt)
      warn "当前使用宝塔面板「Node 项目」托管，请在宝塔面板中点击停止服务。"
      ;;
    nohup)
      if [[ -f "$PID_FILE" ]]; then
        local pid
        pid="$(cat "$PID_FILE" || true)"
        if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
          kill "$pid" 2>/dev/null || true
          local i
          for i in $(seq 1 20); do
            kill -0 "$pid" 2>/dev/null || break
            sleep 0.25
          done
          if kill -0 "$pid" 2>/dev/null; then
            kill -9 "$pid" 2>/dev/null || true
          fi
        fi
        rm -f "$PID_FILE"
        ok "已停止后台进程"
      else
        info "未检测到正在运行的后台进程"
      fi
      ;;
    *)
      fail "不支持的服务托管方式：${HUTAO_SERVICE_MANAGER}"
      ;;
  esac
}

start_or_restart_service() {
  mkdir -p "$RUNTIME_DIR" "$(dirname "$HUTAO_DB_PATH")"

  case "$HUTAO_SERVICE_MANAGER" in
    systemd)
      info "正在配置并重启 systemd 服务 ${SERVICE_NAME}..."
      write_systemd_unit
      run_as_root systemctl restart "$SERVICE_NAME"
      ;;
    pm2)
      command -v pm2 >/dev/null 2>&1 || fail "未找到 pm2 命令，请先安装 pm2 或切换托管方式。"
      info "正在通过 PM2 启动/重启 ${SERVICE_NAME}..."
      if pm2 describe "$SERVICE_NAME" >/dev/null 2>&1; then
        pm2 restart "$SERVICE_NAME" --update-env
      else
        pm2 start "${APP_DIR}/server/dist/index.js" \
          --name "$SERVICE_NAME" \
          --cwd "$APP_DIR" \
          --interpreter "$HUTAO_NODE_BIN"
      fi
      pm2 save >/dev/null 2>&1 || true
      ;;
    bt)
      ok "构建完成！当前配置为宝塔面板「Node 项目」托管，请在宝塔面板中重启该项目即可生效。"
      cat <<EOF

宝塔面板「网站 → Node 项目 → 添加 Node 项目」参考参数：
  项目目录：${APP_DIR}
  启动命令：npm run start --workspace server
  运行端口：${HUTAO_API_PORT}
  环境变量：
    HUTAO_API_HOST=${HUTAO_API_HOST}
    HUTAO_API_PORT=${HUTAO_API_PORT}
    HUTAO_DB_PATH=${HUTAO_DB_PATH}
EOF
      return 0
      ;;
    nohup)
      info "正在以本地后台模式重启服务..."
      stop_service
      NODE_ENV=production nohup "$HUTAO_NODE_BIN" "${APP_DIR}/server/dist/index.js" >>"$LOG_FILE" 2>&1 </dev/null &
      echo "$!" >"$PID_FILE"
      ;;
    *)
      fail "不支持的服务托管方式：${HUTAO_SERVICE_MANAGER}"
      ;;
  esac

  health_check
}

health_check() {
  local api_url="http://127.0.0.1:${HUTAO_API_PORT}/api/v1/wallet"
  local web_url="http://127.0.0.1:${HUTAO_API_PORT}/"
  local i

  info "正在进行服务健康检查（端口 ${HUTAO_API_PORT}）..."
  for i in $(seq 1 30); do
    if "$HUTAO_NODE_BIN" -e "
      Promise.all([fetch('${api_url}'), fetch('${web_url}')])
        .then(([a, w]) => process.exit(a.ok && w.ok ? 0 : 1))
        .catch(() => process.exit(1));
    " >/dev/null 2>&1; then
      ok "服务启动成功，接口与前端页面均正常响应！"
      print_summary
      return 0
    fi
    sleep 0.5
  done

  warn "健康检查超时（15 秒内未收到 200 响应），最近日志如下："
  show_logs 40 || true
  fail "服务未能正常启动，请根据以上日志排查。"
}

show_logs() {
  local lines="${1:-80}"
  case "$HUTAO_SERVICE_MANAGER" in
    systemd)
      run_as_root journalctl -u "$SERVICE_NAME" -n "$lines" --no-pager
      ;;
    pm2)
      pm2 logs "$SERVICE_NAME" --lines "$lines" --nostream
      ;;
    nohup)
      if [[ -f "$LOG_FILE" ]]; then
        tail -n "$lines" "$LOG_FILE"
      else
        info "暂无日志文件（${LOG_FILE}）"
      fi
      ;;
    bt)
      info "请在宝塔面板「网站 → Node 项目 → 项目日志」中查看日志。"
      ;;
  esac
}

show_status() {
  info "托管模式：${HUTAO_SERVICE_MANAGER}"
  info "监听配置：${HUTAO_API_HOST}:${HUTAO_API_PORT}"
  info "数据库路径：${HUTAO_DB_PATH}"

  case "$HUTAO_SERVICE_MANAGER" in
    systemd)
      run_as_root systemctl status "$SERVICE_NAME" --no-pager || true
      ;;
    pm2)
      pm2 status "$SERVICE_NAME" || true
      ;;
    nohup)
      if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE" 2>/dev/null)" 2>/dev/null; then
        ok "后台进程运行中（PID: $(cat "$PID_FILE")）"
      else
        warn "后台进程未运行"
      fi
      ;;
    bt)
      info "请在宝塔面板「Node 项目」中查看进程状态"
      ;;
  esac

  if "$HUTAO_NODE_BIN" -e "fetch('http://127.0.0.1:${HUTAO_API_PORT}/api/v1/wallet').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; then
    ok "健康检查：http://127.0.0.1:${HUTAO_API_PORT}/api/v1/wallet 正常"
  else
    warn "健康检查：端口 ${HUTAO_API_PORT} 当前无响应"
  fi
}

print_summary() {
  local lan_ip ver
  lan_ip="$(detect_lan_ip)"
  ver="$("$HUTAO_NODE_BIN" -e "const fs=require('fs');console.log(JSON.parse(fs.readFileSync(process.argv[1],'utf8')).version)" "${APP_DIR}/package.json" 2>/dev/null || echo 'unknown')"

  printf '\n'
  printf '============================================================\n'
  printf '  HuTao Wallet v%s 已就绪\n' "$ver"
  printf '============================================================\n'
  if [[ "$HUTAO_API_HOST" == "0.0.0.0" && -n "$lan_ip" ]]; then
    printf '  局域网访问：http://%s:%s/#/main\n' "$lan_ip" "$HUTAO_API_PORT"
  fi
  printf '  本机访问：  http://127.0.0.1:%s/#/main\n' "$HUTAO_API_PORT"
  printf '  账本数据：  %s\n' "$HUTAO_DB_PATH"
  printf '  每日备份：  %s.backups\n' "$HUTAO_DB_PATH"
  printf '  配置文件：  %s\n' "$ENV_FILE"
  printf '------------------------------------------------------------\n'
  printf '  常用运维命令（在 %s 下执行）：\n' "$APP_DIR"
  printf '    ./deploy.sh            一键拉取最新代码并升级\n'
  printf '    ./deploy.sh v0.1.0     切换到指定版本标签\n'
  printf '    ./deploy.sh --status   查看状态\n'
  printf '    ./deploy.sh --logs     查看日志\n'
  printf '    ./deploy.sh --restart  重启服务\n'
  printf '============================================================\n\n'
}

main() {
  local action="deploy"
  local no_pull=0
  local force_install=0
  local target_ref=""

  while [[ $# -gt 0 ]]; do
    case "$1" in
      -h|--help)
        print_help
        exit 0
        ;;
      --no-pull)
        no_pull=1
        ;;
      --force-install)
        force_install=1
        ;;
      --restart)
        action="restart"
        ;;
      --stop)
        action="stop"
        ;;
      --status)
        action="status"
        ;;
      --logs)
        action="logs"
        ;;
      -*)
        fail "未知参数：$1（使用 ./deploy.sh --help 查看用法）"
        ;;
      *)
        [[ -z "$target_ref" ]] || fail "多余的位置参数：$1"
        target_ref="$1"
        ;;
    esac
    shift
  done

  load_env
  detect_node_bin

  case "$action" in
    stop)
      stop_service
      ;;
    status)
      show_status
      ;;
    logs)
      show_logs 80
      ;;
    restart)
      start_or_restart_service
      ;;
    deploy)
      if [[ "$no_pull" -eq 0 ]]; then
        pull_code "$target_ref"
      fi
      install_deps_and_build "$force_install"
      start_or_restart_service
      ;;
  esac
}

main "$@"
