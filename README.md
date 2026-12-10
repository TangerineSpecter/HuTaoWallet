<div align="center">

<br/>

<h1>HuTao Wallet</h1>
<h4>胡桃记账本 —— 轻量、清透、可私有部署的个人财务与日常记账系统</h4>

<p align="center">
  <a href="https://github.com/TangerineSpecter/HuTaoWallet/releases">
    <img src="https://img.shields.io/badge/Version-v0.1.1-E06C66?style=flat&logo=gitbook&logoColor=white" alt="HuTao Wallet Version">
  </a>
  <a href="https://github.com/TangerineSpecter/HuTaoWallet/releases/latest">
    <img src="https://img.shields.io/github/v/release/TangerineSpecter/HuTaoWallet?display_name=tag&sort=semver&style=flat&logo=github&label=Release&color=6D59FE" alt="GitHub Release">
  </a>
  <a href="https://github.com/TangerineSpecter/HuTaoWallet/blob/master/LICENSE">
    <img src="https://img.shields.io/github/license/TangerineSpecter/HuTaoWallet?style=flat&color=3B95F5" alt="License">
  </a>
  <a href="https://github.com/TangerineSpecter/HuTaoWallet/stargazers">
    <img src="https://img.shields.io/github/stars/TangerineSpecter/HuTaoWallet?style=flat&logo=github&color=3BB28A" alt="GitHub Stars">
  </a>
  <a href="https://github.com/TangerineSpecter/HuTaoWallet/commits/master">
    <img src="https://img.shields.io/github/last-commit/TangerineSpecter/HuTaoWallet?style=flat&logo=git&color=6D59FE" alt="Last Commit">
  </a>
  <br/>
  <a href="https://nodejs.org/">
    <img src="https://img.shields.io/badge/Node.js-%3E%3D24-339933?style=flat&logo=nodedotjs&logoColor=white" alt="Node.js">
  </a>
  <a href="https://vuejs.org/">
    <img src="https://img.shields.io/badge/Vue-3.2-4FC08D?style=flat&logo=vuedotjs&logoColor=white" alt="Vue">
  </a>
  <a href="https://www.typescriptlang.org/">
    <img src="https://img.shields.io/badge/TypeScript-4.9-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript">
  </a>
  <a href="https://vitejs.dev/">
    <img src="https://img.shields.io/badge/Vite-4.2-646CFF?style=flat&logo=vite&logoColor=white" alt="Vite">
  </a>
  <a href="https://pinia.vuejs.org/">
    <img src="https://img.shields.io/badge/Pinia-2.0-FFD859?style=flat&logo=pinia&logoColor=2c3e50" alt="Pinia">
  </a>
  <a href="https://fastify.dev/">
    <img src="https://img.shields.io/badge/Fastify-5.x-000000?style=flat&logo=fastify&logoColor=white" alt="Fastify">
  </a>
  <a href="https://orm.drizzle.team/">
    <img src="https://img.shields.io/badge/SQLite-Drizzle%20ORM-003B57?style=flat&logo=sqlite&logoColor=white" alt="SQLite + Drizzle ORM">
  </a>
</p>

<img width="92%" style="border-radius:10px;margin-top:16px;margin-bottom:16px;box-shadow: 0 6px 24px rgba(0,0,0,0.08);" src="public/main.png" alt="HuTao Wallet 主界面预览" />

</div>

## 项目简介

> ^_^ 没错，就是原神那个「大丘丘病了，二丘丘瞧，没事埋七七」的胡桃。

**HuTao Wallet（胡桃记账本）** 是一款面向个人日常财务管理的自托管记账系统，采用**本地 SQLite 存储 + 单端口前后端一体运行**，数据完全掌握在自己手里。项目针对个人使用习惯打磨，欢迎有兴趣的小伙伴自部署或 Fork 定制。

## 当前系统版本

```
0.1.1
```

## 核心功能

- **记账与流水管理**
  - 支持支出、收入、转账、还款四类流水，全站统一色彩语义；支持一/二级精细分类、通用标签、快捷记账模板与金额算式输入。
  - 支持流水纠错与原额余额回撤，提供「全量流水」多维筛选与 CSV 导出（含原币、入账金额与折算主货币金额）。
- **多账本与多币种**
  - 支持创建多个独立账本空间并维护各自独立的分类目录，统计页可自由多选账本联合对账。
  - 内置 28 种常用外币，每日定时同步 [Frankfurter](https://frankfurter.dev/) 参考汇率并支持手动校准；外币消费自动折算入账且保留原币明细。
- **资产账户、信用卡与往来闭环**
  - 区分资金、信用、充值、理财与应收应付账户，支持账户独立币种、余额校准及净资产历史趋势回溯。
  - 支持信用卡账单日/还款日设置、银行账单核对与分期还款表，以及报销、退款与借入借出闭环追踪。
- **预算与周期账单**
  - 支持分账本与分类月度预算、上月结转开关、剩余日均可用计算与 85% 预警提示。
  - 支持按周、月、季、年配置周期扣款/定投规则，自动补记停机期间到期账单，并支持浏览器到期提醒。
- **自动备份、远端同步与一键更新**
  - 后端每日自动生成本地快照（默认保留最近 14 天与恢复前备份），支持版本化 JSON 导入导出及 WebDAV / SFTP 手动同步。
  - 系统内置版本检测（顶栏新版本角标提示），支持在「关于」页直接点击按钮拉取最新 Tag 完成构建与重启。

---

## 快速部署（免 Docker，适配内网主机 / 宝塔面板）

项目构建后由 Fastify **单进程单端口**同时托管前端页面与接口，无需 Docker、不用拉镜像，几秒钟即可完成更新，非常适合部署在内网 mini 主机、NAS 或已安装宝塔面板的 Linux 服务器。

### 1. 环境准备

主机需安装 `git` 与 **Node.js >= 24**：
- **宝塔面板用户**：在宝塔后台进入「网站 → Node 项目 → Node 版本管理器」，安装 Node `24.x` 即可（脚本会自动扫描宝塔的 Node 路径，无需手动改 `PATH`）。
- **普通 Linux / macOS 用户**：可使用 `nvm install 24` 或官网包安装。

### 2. 一键安装向导

任选以下任一方式运行，全程提供默认值，**一路回车**即可完成安装、构建、守护进程配置与健康检查：

```sh
# 方式一：空主机直接一条命令下载并部署
curl -fsSL https://raw.githubusercontent.com/TangerineSpecter/HuTaoWallet/master/install.sh | bash

# 方式二：先克隆仓库，再运行本地向导
git clone https://github.com/TangerineSpecter/HuTaoWallet.git
cd HuTaoWallet
./install.sh
```

> 如需跳过交互直接按默认配置安装，可追加 `--yes`；如需指定镜像仓库或安装特定版本标签，可传 `--repo <git-url>` 或 `--ref v0.1.0`。

安装向导会生成持久化配置文件 `.env.deploy`（默认项如下）：

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| 安装目录 | `/www/wwwroot/HuTaoWallet`（无宝塔时为 `~/HuTaoWallet`） | 源码与构建产物所在目录 |
| 数据目录 | 与安装目录同级的 `hutao-data/` | 独立存放 `hutao.sqlite` 与每日备份，升级代码不丢数据 |
| 服务端口 | `3000` | 单端口同时访问页面与接口 |
| 监听地址 | `0.0.0.0` | 允许局域网其他设备直连；仅通过宝塔反代可改为 `127.0.0.1` |
| 守护方式 | 自动识别 `systemd` / `pm2` / `bt` / `nohup` | Linux 主机默认生成开机自启 `systemd` 服务 |

安装完成后，脚本会打印本机与局域网访问地址（例如 `http://192.168.1.50:3000/#/main`）。

### 3. 日常更新与运维

#### 方式 A：系统内一键更新（推荐）
- 后端启动后及每 6 小时会自动检测 GitHub 最新正式 Release / Tag。
- 发现新版本时，页面左上角版本号旁会出现 **「有新版」** 提示；点击进入 **「关于 → 版本检测与一键更新」** 即可查看更新日志并一键升级、查看实时日志并自动重连刷新。
- 以普通用户运行的 systemd 服务会在页面提示使用服务器终端执行更新，部署脚本会按当前用户的权限使用 sudo。

#### 方式 B：命令行运维（`deploy.sh`）
在项目目录下执行：

```sh
./deploy.sh                  # 拉取最新代码、按需装依赖（lockfile 未变自动跳过）、构建并重启
./deploy.sh v0.1.0           # 切换到指定版本标签并部署
./deploy.sh --status         # 查看运行状态与健康检查
./deploy.sh --logs           # 查看最近运行日志
./deploy.sh --restart        # 重启服务
./deploy.sh --stop           # 停止服务
```

### 4. 宝塔面板与安全提醒

- **放行端口**：若局域网手机或电脑无法打开页面，请在宝塔「安全 → 防火墙」放行对应端口（默认 TCP `3000`）。
- **绑定域名 / 80 端口**：在宝塔新建网站并添加反向代理指向 `http://127.0.0.1:3000` 即可。
- **公网访问注意**：本应用为**个人单用户无登录鉴权**设计，如计划暴露到公网，**务必**在宝塔 Nginx 开启密码访问（Basic Auth）、前置零信任网关（如 Cloudflare Access）或通过 Tailscale 等内网穿透私有访问。

---

## 环境变量说明

通过修改 `.env.deploy`（随后运行 `./deploy.sh --restart`）或启动进程环境变量即可生效。

### 基础运行参数

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `HUTAO_API_HOST` | `127.0.0.1`（部署脚本默认 `0.0.0.0`） | 后端监听地址 |
| `HUTAO_API_PORT` | `3000` | 后端服务端口 |
| `HUTAO_DB_PATH` | `server/data/hutao.sqlite` | SQLite 路径（自动备份保存在同路径追加 `.backups`） |
| `HUTAO_STATIC_DIR` | `dist` | 托管前端产物目录，设为 `off` 可关闭静态托管 |
| `HUTAO_SELF_UPDATE` | 开启 | 设为 `off` 可禁用网页端一键触发更新 |
| `HUTAO_UPDATE_REPO` | `TangerineSpecter/HuTaoWallet` | 版本检测所用的 GitHub 仓库（Fork 用户可替换） |

### 远端备份同步（可选）

在「设置 → 基础偏好 → 远端自动同步备份」中可直接填写保存 WebDAV / SFTP 连接参数、测试连接并切换自动同步频率（**关闭 / 数据变更后自动 / 每小时 / 每天**），每个远端自动保留最近 **10 份**历史快照（超出自动清理），凭据以 `0600` 权限保存在 `.backups/remote-sync.json`，不会随账本备份导出。

同时也支持通过后端环境变量提供默认连接参数（页面未保存覆盖时生效）：

| 变量 | 说明 |
| --- | --- |
| `HUTAO_WEBDAV_URL` | 已存在的 WebDAV 目录地址（支持 HTTPS 及局域网 HTTP） |
| `HUTAO_WEBDAV_USER` / `HUTAO_WEBDAV_PASSWORD` | WebDAV 认证凭据（匿名目录可省略） |
| `HUTAO_SFTP_HOST` / `HUTAO_SFTP_USER` / `HUTAO_SFTP_DIR` | SFTP 主机、用户与可写远端绝对目录 |
| `HUTAO_SFTP_PORT` | SFTP 端口，默认 `22` |
| `HUTAO_SFTP_IDENTITY` / `HUTAO_SFTP_KNOWN_HOSTS` | 私钥与主机指纹文件绝对路径（省略时使用 OpenSSH 默认配置） |

---

## 本地开发

推荐使用 Node.js 24（安装 nvm 后在项目根目录执行 `nvm install` 会自动读取 `.nvmrc`）：

```sh
npm ci
```

| 命令 | 启动内容 | 访问地址 |
| --- | --- | --- |
| `./local.sh` | 前端 + 内置 Mock 演示数据 | `http://127.0.0.1:5174/#/main` |
| `./dev.sh` | 前端 + Fastify + 本地 SQLite | `http://127.0.0.1:5173/#/main` |

端口被占用时可通过环境变量临时覆盖，例如：`HUTAO_WEB_PORT=5180 HUTAO_API_PORT=3001 ./dev.sh`。

常用研发命令：

```sh
npm test                              # 运行单元测试
npm run build                         # 构建前端与后端生产产物（dist/ 与 server/dist/）
npm run build:mock                    # 构建纯静态 Mock 演示包（dist-mock/）
npm run preview:mock                  # 本地预览 dist-mock/（端口 4174）
npm run db:generate --workspace server # 修改表结构后生成 Drizzle 迁移 SQL
npm run db:migrate --workspace server  # 手动执行数据库迁移
```

开发数据库查询、迁移或批处理前，请查阅 [SQLite SQL 与批处理规范](docs/SQLite-SQL与批处理规范.md)。

---

## 版本发布

项目内置 [scripts/release.mjs](scripts/release.mjs) 统一同步系统版本号（`package.json`、`server/package.json`、`package-lock.json` 与 `README.md`）并自动校验、提交、打 Tag 与推送：

```sh
npm run release                    # 在终端提示输入版本号或递增类型，直接回车取消
npm run release -- 0.2.0           # 升级至指定版本，测试构建后提交、打 v0.2.0 标签并推送
npm run release -- patch           # 按语义化版本自动递增（支持 patch / minor / major）
npm run release -- 0.2.0 --no-push # 仅本地提交并打标签，暂不推送
npm run release -- --check         # 校验所有配置文件与 README 版本号是否一致
```

推送 `v*` 标签后，`.github/workflows/release.yml` 会自动验证版本一致性、执行测试与构建并生成对应的 GitHub Release。

---

## 技术栈与开源协议

- **前端**：Vue 3 + TypeScript + Vite + Pinia + ECharts + `@icon-park/vue-next`
- **后端**：Fastify 5 + Drizzle ORM + SQLite（`better-sqlite3`）
- **开源协议**：本项目基于 [Apache-2.0](LICENSE) 协议开源。
