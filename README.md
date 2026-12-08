<div align="center">

<br/>
<br/>

  <h1 align="center">
    HuTao Wallet
  </h1>
  <h4 align="center">
    胡 桃 记 账 本，一款记录你日常开销的记账本系统
  </h4>
</div>

<p align="center">
  <a href="https://github.com/TangerineSpecter/HuTaoWallet/releases">
    <img src="https://img.shields.io/badge/Version-v0.1.0-E06C66?style=flat&logo=gitbook&logoColor=white" alt="HuTao Wallet Version">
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

<div align="center">
  <img  width="92%" style="border-radius:10px;margin-top:20px;margin-bottom:20px;box-shadow: 2px 0 6px gray;" src="public/main.png" />
</div>
<br>

## 项目介绍
> ^_^没错就是原神那个大丘丘病了，二丘丘瞧，没事埋七七的胡桃。

本项目主要用于日常账本记录使用，目前还在开发阶段...

> 敲黑板
```
本项目主要根据个人使用习惯进行开发，针对市面上很多App或多或少存在不满意的地方，所以仅开发个人使用，有兴趣的小伙伴也可以Fork去使用。
```

## 当前系统版本
```
0.1.0
```

## 相关技术

**搭建框架：**
- Vue 3 + TypeScript + Vite + Pinia
- ECharts（按需引入）+ `@icon-park/vue-next`
- Fastify + Drizzle ORM + SQLite（后端服务）

## 本地开发

使用 Node.js 24。使用 nvm 时，在项目目录运行 `nvm install` 会读取 `.nvmrc`。

```sh
npm ci
```

| 命令 | 启动内容 | 首页 |
| --- | --- | --- |
| `./local.sh` | Vue 前端和 Mock 演示数据 | `http://127.0.0.1:5174/#/main` |
| `./dev.sh` | Vue 前端、Fastify、SQLite | `http://127.0.0.1:5173/#/main` |

开发模式将 `/api/v1` 转发给 `127.0.0.1:3000`。可请求 `GET /api/v1/wallet` 验证代理与数据库。按 Ctrl+C 停止服务。

端口占用时，可用 `HUTAO_WEB_PORT` 和 `HUTAO_API_PORT` 覆盖默认值，例如 `HUTAO_WEB_PORT=5180 HUTAO_API_PORT=3001 ./dev.sh`。

Fastify 启动前会执行 Drizzle 的待应用迁移。SQLite 默认保存到 `server/data/hutao.sqlite`，可通过 `HUTAO_DB_PATH` 指定绝对路径或相对于 `server/` 的路径。
同一个数据库的迁移通过旁边的 `.migration-lock` 文件排队。升级已有账本时，如果发现小数分的期初余额或分类类型不匹配的流水，迁移会回滚并报告错误，保留旧数据供核对。

```sh
npm run db:generate --workspace server # 修改表定义后生成迁移 SQL
npm run db:migrate --workspace server  # 单独应用迁移
npm run build                         # 构建前端和后端
```

预览打包后的 Mock 页面时，先构建演示产物，再打开 `http://127.0.0.1:4174/#/main`。

```sh
npm run build:mock
npm run preview:mock
```

演示产物写入 `dist-mock/`。`npm run build` 构建真实接口模式的产物，预览时需同时运行 Fastify。

## 版本发布

项目通过 `scripts/release.mjs` 统一管理系统版本号（`package.json`、`server/package.json`、`package-lock.json`，前端顶栏与「关于」页自动读取 `package.json` 版本）与 `README.md` 版本铭牌及说明，并自动完成校验、提交、打 Tag 与推送：

```sh
npm run release -- 0.1.0          # 升级到指定版本，构建测试后提交、打 v0.1.0 tag 并推送
npm run release -- patch          # 按语义化版本递增（支持 patch / minor / major）
npm run release -- 0.1.0 --no-push # 仅本地提交并打 tag，暂不推送远端
npm run release -- --check        # 检查各配置文件与 README 版本号是否一致
```

推送 `v*` 标签到 GitHub 后，`.github/workflows/release.yml` 会自动校验版本一致性、执行测试与构建并创建对应的 GitHub Release。

## 账本接口

接口统一以 `/api/v1` 开头，由本地单用户服务提供。

| 方法与路径 | 用途 |
| --- | --- |
| `GET /wallet` | 返回 `{ revision, resources }`，供页面初始化与重新载入 |
| `GET /books`、`/categories`、`/tags`、`/records` | 读取账本、分账本分类、全局标签及交易记录 |
| `GET /accounts`、`/budgets`、`/reminders`、`/periodic-rules`、`/settings` | 读取账户与余额、预算、待还提醒、周期规则及偏好 |
| `PATCH /wallet` | 提交 `{ revision, changes, recordChanges }`，把一起变更的资源放在同一个事务里 |
| `POST /wallet/restore` | 提交 `{ revision, version: 1, resources }`，通过校验后原子恢复完整账本 |
| `POST /settings/reset` | 提交 `{ revision, confirm: "RESET", clearLocalBackups?: boolean }`，清空本地业务数据与汇率缓存，返回初始快照。传入 `true` 时同时清除本地快照 |
| `GET /exchange-rates`、`POST /exchange-rates/sync` | 读取参考汇率及最近同步时间，或请求立即同步 |
| `GET /rate-overrides` | 读取用户手动校准。通过 `PATCH /wallet` 更新，提交空对象可清除 |

单资源读取返回 `{ revision, data }`。`changes` 的键和 `resources` 一致，每个值为该资源修改后的完整内容。记一笔时同时提交 `recordChanges.upsert` 和 `changes.accounts`。改名和删除关联标签时，`recordChanges.upsert` 只包含受影响的记录。可用 `recordChanges.remove` 提供待删除记录的 ID。同一请求可以使用 `recordChanges` 或通过 `changes.records` 替换完整记录列表。记录的 `type` 为 `0` 支出、`1` 收入、`2` 转账或 `3` 还款。外币记录保留 `originalAmount` 和 `originalCurrency`，以及入账时的 `amount` 和 `currency`。修改成功返回新 `revision`，旧版本提交返回 HTTP 409，关联校验失败返回 HTTP 422。

服务在无缓存时启动补拉，并在每天北京时间 09:00 后同步 [Frankfurter v2 参考汇率](https://frankfurter.dev/)。同步失败时保留已有报价，约 10 分钟后重试。汇率接口中的 `rateToCny` 表示 1 单位该外币折合的人民币，`quotedOn` 是数据源报价日期。人民币为锚定币，覆盖美元、欧元、港澳台货币、日元、韩元及常用东南亚货币等 28 个外币。手动校准优先用于换算。

首次使用真实服务从空账本开始。重置后应用生成一个空的默认账本，分类选择器提供内置分类，公共汇率由同步任务重新获取。

## 日常管理

- **流水纠错**。从首页近期账单编辑或删除流水，流水和相关账户余额一起保存。新流水记录入账时的实际余额变动，纠错时可原额撤回。早期流水没有这项数据，涉及历史汇率变化或超额还款时需核对回算余额。
- **预算**。预算页可自定义月度总额和各支出分类金额，输入 0 可清除配置。「剩余日均可用」按北京时间计入今天。设置中的预算预警开关控制 85% 分类预警。
- **周期账单**。每条规则选择账本、分类和账户，按账户币种设置每月固定金额。短月按月末到期。自动入账从启用日开始，在本地后端启动时和运行期间每分钟检查。停机期间到期的账单会补记，同一规则同一月份最多入账一次。暂停期间到期的账单直接跳过。删除规则会保留已入账流水。
- **到期提醒**。在账户设置为信用账户填写每月还款日，首页会显示待还余额和尚未入账的周期账单到期状态。浏览器允许通知后，可在提醒偏好开启桌面通知，钱包页面打开期间生效。
- **迁移和备份**。「设置 → 基础偏好 → 账本迁移与备份」导出版本化 JSON。导入会先展示账本、流水、账户数量和覆盖确认；整份备份通过校验后才会替换当前数据。可直接在另一台设备恢复同一份文件。备份包含手动汇率校准，公共参考汇率由服务重新同步。

## 全量流水与信用卡

- 从首页「近期账单 → 全量流水」查询任意账期。筛选与导出使用同一批结果。CSV 包含入账金额、原币金额和按当前汇率折算到主货币的金额，缺少参考汇率时折算列留空。
- 从「账户 → 信用卡账单与分期」选择信用账户并设置账单日和还款日。短月按月末出账，到期日取出账后最近的配置日期，可在录入银行账单时修改。
- 银行账单按实际应还金额录入。本期剩余会扣除出账日之后已记录、且有实际余额变动的信用卡还款。早期还款记录缺少余额变动时会单独提示。
- 分期输入本金、总费用、首期日期和期数，按分分配每期金额，剩余的分配到前几期。分期表用于查看预计还款，实际付款通过「信用卡还款」记录。

## 自动备份与远端同步

在「设置 → 基础偏好 → 自动备份与远端同步」管理本地和远端版本。后端默认启用自动备份，在北京时间每个运行日保存一份快照，支持立即更新当日版本。默认目录为 SQLite 文件路径追加 `.backups`，保留最近 14 份每日备份和最近 14 份恢复前快照。恢复前会先备份当前数据库的账本。各设备都使用相同的远端目录和文件 `hutaowallet.json`。

将连接参数作为 Fastify 进程的环境变量传入，再重启后端。凭据无需输入网页，也不会随账本备份导出。

| 变量 | 用途 |
| --- | --- |
| `HUTAO_WEBDAV_URL` | 已存在的 WebDAV 目录 HTTPS 地址 |
| `HUTAO_WEBDAV_USER` / `HUTAO_WEBDAV_PASSWORD` | WebDAV 用户名和密码。目录无需认证时可都省略 |
| `HUTAO_SFTP_HOST` / `HUTAO_SFTP_USER` | SFTP 主机和用户 |
| `HUTAO_SFTP_DIR` | 已存在且可写的远端绝对目录，支持字母、数字、点、下划线、横杠和路径分隔符 |
| `HUTAO_SFTP_PORT` | SFTP 端口，默认 22 |
| `HUTAO_SFTP_IDENTITY` | 私钥文件绝对路径。省略时由本机 OpenSSH 尝试默认密钥和 SSH agent |
| `HUTAO_SFTP_KNOWN_HOSTS` | 已核验的服务器主机密钥文件绝对路径。省略时采用 OpenSSH 默认位置 |

点「检查 WebDAV」或「检查 SFTP」读取远端版本。上传会检查本地版本和刚检查的远端版本，WebDAV 覆盖要求服务器支持强 ETag 和条件写入，SFTP 使用目录锁及远端临时文件改名。若 SFTP 上传进程异常退出并留下 `.hutaowallet-sync-lock`，先确认没有其他设备正在上传，再在服务端删除空锁目录后重试。拉取时先预览再确认，确认后以远端快照恢复本地账本。两个设备都有新流水时，先导出并核对各自数据再选择要保留的快照。远端同步按手动推送与拉取设计，使用完整快照。

## 帮助

