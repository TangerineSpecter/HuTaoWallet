#!/usr/bin/env bash
set -euo pipefail

REPO_URL="${HUTAO_REPO_URL:-https://github.com/TangerineSpecter/HuTaoWallet.git}"
AUTO_YES=0
TARGET_REF=""

info()  { printf '\033[1;34m[HuTao 安装向导]\033[0m %s\n' "$*"; }
ok()    { printf '\033[1;32m[HuTao 安装向导]\033[0m %s\n' "$*"; }
warn()  { printf '\033[1;33m[HuTao 安装向导]\033[0m %s\n' "$*"; }
fail()  { printf '\033[1;31m[HuTao 安装向导]\033[0m %s\n' "$*" >&2; exit 1; }

print_help() {
  cat <<'EOF'
HuTao Wallet 傻瓜式一键安装脚本（无需 Docker，适配内网主机与宝塔面板）

用法:
  方式一（在空机器上直接一键下载并部署）:
    curl -fsSL https://raw.githubusercontent.com/TangerineSpecter/HuTaoWallet/master/install.sh | bash

  方式二（克隆仓库后本地执行）:
    ./install.sh [选项]

选项:
  -y, --yes             使用默认配置全自动安装，跳过交互确认
  --ref <branch|tag>    安装指定分支或发布标签（例如 --ref v0.1.0）
  --repo <git-url>      指定 Git 仓库地址（国内加速镜像可用）
  -h, --help            显示此帮助信息
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    -y|--yes)
      AUTO_YES=1
      ;;
    --ref)
      TARGET_REF="${2:-}"
      [[ -n "$TARGET_REF" ]] || fail "--ref 缺少参数"
      shift
      ;;
    --repo)
      REPO_URL="${2:-}"
      [[ -n "$REPO_URL" ]] || fail "--repo 缺少参数"
      shift
      ;;
    -h|--help)
      print_help
      exit 0
      ;;
    *)
      fail "未知参数：$1（使用 --help 查看用法）"
      ;;
  esac
  shift
done

prompt_value() {
  local label="$1"
  local default_val="$2"
  local answer=""

  if [[ "$AUTO_YES" -eq 1 ]] || [[ ! -r /dev/tty ]]; then
    printf '%s' "$default_val"
    return
  fi

  printf '%s [默认: %s]: ' "$label" "$default_val" >/dev/tty
  IFS= read -r answer </dev/tty || true
  if [[ -z "$answer" ]]; then
    printf '%s' "$default_val"
  else
    printf '%s' "$answer"
  fi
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
    printf '\n' >&2
    if [[ -d /www/server/panel ]]; then
      warn "检测到宝塔面板，但尚未找到 Node.js 24+。"
      warn "请先在宝塔面板操作：网站 → Node 项目 → Node 版本管理器 → 安装 Node 24（如 v24.x），"
      warn "安装完成后重新运行本脚本即可自动识别！"
    else
      warn "未检测到 Node.js 24+，请先安装 Node.js 24（推荐使用 nvm install 24）后重新运行。"
    fi
    exit 1
  fi

  printf '%s' "$best_bin"
}

is_hutao_repo() {
  local dir="$1"
  [[ -f "${dir}/package.json" && -f "${dir}/deploy.sh" ]] && grep -q '"hutaofortune"' "${dir}/package.json" 2>/dev/null
}

default_service_manager() {
  if [[ "$(uname -s)" == "Linux" ]] && command -v systemctl >/dev/null 2>&1 && [[ -d /run/systemd/system ]]; then
    if [[ "$(id -u)" -eq 0 ]] || command -v sudo >/dev/null 2>&1; then
      printf 'systemd'
      return
    fi
  fi
  if command -v pm2 >/dev/null 2>&1; then
    printf 'pm2'
    return
  fi
  printf 'nohup'
}

printf '\n'
printf '============================================================\n'
printf '  HuTao Wallet 傻瓜式一键部署向导（纯 Node 原生，免 Docker）\n'
printf '============================================================\n\n'

command -v git >/dev/null 2>&1 || fail "未安装 git，请先安装 git 后重试。"

NODE_BIN="$(detect_node_bin)"
ok "已识别到 Node.js：${NODE_BIN} ($("$NODE_BIN" -v))"

# 1. 确定安装目录
SCRIPT_DIR=""
if [[ -n "${BASH_SOURCE[0]:-}" && -f "${BASH_SOURCE[0]}" ]]; then
  SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
fi

if [[ -n "$SCRIPT_DIR" ]] && is_hutao_repo "$SCRIPT_DIR"; then
  DEFAULT_INSTALL_DIR="$SCRIPT_DIR"
elif is_hutao_repo "$PWD"; then
  DEFAULT_INSTALL_DIR="$PWD"
elif [[ -d /www/wwwroot ]]; then
  DEFAULT_INSTALL_DIR="/www/wwwroot/HuTaoWallet"
else
  DEFAULT_INSTALL_DIR="${HOME}/HuTaoWallet"
fi

INSTALL_DIR="$(prompt_value "1/5 安装目录" "$DEFAULT_INSTALL_DIR")"

# 2. 账本数据目录（默认放在安装目录外，升级代码不丢数据）
DEFAULT_DATA_DIR="$(dirname "$INSTALL_DIR")/hutao-data"
DATA_DIR="$(prompt_value "2/5 账本数据持久化目录（建议独立于代码目录）" "$DEFAULT_DATA_DIR")"
DB_PATH="${DATA_DIR%/}/hutao.sqlite"

# 3. 端口与监听地址
API_PORT="$(prompt_value "3/5 服务端口" "3000")"
if ! [[ "$API_PORT" =~ ^[0-9]+$ ]] || [[ "$API_PORT" -lt 1 || "$API_PORT" -gt 65535 ]]; then
  fail "端口号无效：${API_PORT}（需为 1~65535 的整数）"
fi

API_HOST="$(prompt_value "4/5 监听地址（0.0.0.0 允许局域网直接访问；仅走宝塔反代可填 127.0.0.1）" "0.0.0.0")"

# 4. 守护进程方式
DEFAULT_MGR="$(default_service_manager)"
SERVICE_MANAGER="$(prompt_value "5/5 后台守护方式（systemd / pm2 / bt / nohup）" "$DEFAULT_MGR")"
case "$SERVICE_MANAGER" in
  systemd|pm2|bt|nohup) ;;
  *) fail "不支持的托管方式：${SERVICE_MANAGER}（可选值：systemd / pm2 / bt / nohup）" ;;
esac

# 5. 获取或更新代码
if is_hutao_repo "$INSTALL_DIR"; then
  info "检测到目录 ${INSTALL_DIR} 已包含 HuTao Wallet 代码，直接使用当前代码。"
else
  if [[ -e "$INSTALL_DIR" && -n "$(ls -A "$INSTALL_DIR" 2>/dev/null || true)" ]]; then
    fail "目标目录 ${INSTALL_DIR} 已存在且非空，请清空或换一个目录。"
  fi
  info "正在克隆仓库到 ${INSTALL_DIR}..."
  mkdir -p "$(dirname "$INSTALL_DIR")"
  git clone "$REPO_URL" "$INSTALL_DIR"
fi

cd "$INSTALL_DIR"

if [[ -n "$TARGET_REF" ]]; then
  info "正在切换到指定版本：${TARGET_REF}"
  git fetch origin --tags --prune
  if git rev-parse -q --verify "refs/tags/${TARGET_REF}" >/dev/null; then
    git checkout --detach "refs/tags/${TARGET_REF}"
  else
    git checkout "$TARGET_REF"
  fi
fi

# 6. 写入 .env.deploy
mkdir -p "$DATA_DIR"
ENV_FILE="${INSTALL_DIR}/.env.deploy"

cat >"$ENV_FILE" <<EOF
# HuTao Wallet 部署配置（由 install.sh 自动生成，可根据需要修改）
HUTAO_NODE_BIN=${NODE_BIN}
HUTAO_API_HOST=${API_HOST}
HUTAO_API_PORT=${API_PORT}
HUTAO_DB_PATH=${DB_PATH}
HUTAO_SERVICE_MANAGER=${SERVICE_MANAGER}

# 如需开启远端同步（WebDAV / SFTP），取消下方注释并填写后执行 ./deploy.sh --restart
# HUTAO_WEBDAV_URL=https://example.com/dav/hutao/
# HUTAO_WEBDAV_USER=
# HUTAO_WEBDAV_PASSWORD=
# HUTAO_SFTP_HOST=
# HUTAO_SFTP_PORT=22
# HUTAO_SFTP_USER=
# HUTAO_SFTP_DIR=
# HUTAO_SFTP_IDENTITY=
# HUTAO_SFTP_KNOWN_HOSTS=
EOF

ok "已生成部署配置：${ENV_FILE}"

# 7. 执行首次构建与启动
chmod +x "${INSTALL_DIR}/deploy.sh" "${INSTALL_DIR}/install.sh"
"${INSTALL_DIR}/deploy.sh" --no-pull

if [[ -d /www/server/panel ]]; then
  cat <<EOF
提示（宝塔面板）：
  1. 如局域网其他设备无法访问 ${API_PORT} 端口，请在宝塔「安全 → 防火墙」放行 TCP ${API_PORT}。
  2. 如想用 80 端口、内网域名或开启访问密码，可在宝塔新建站点并添加反向代理到 http://127.0.0.1:${API_PORT}。
EOF
fi
