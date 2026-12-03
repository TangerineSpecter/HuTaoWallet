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
    <a href="#">
        <img src="https://img.shields.io/badge/HuTao Wallet-0.0.1-green.svg" alt="HuTaoWallet version">
    </a>        
    <a href="#">
        <img src="https://img.shields.io/badge/Vue-3.2.47-green.svg" alt="Vue Version">
    </a>
      <a href="#">
        <img src="https://img.shields.io/badge/Element Plus-2.3.2-green.svg" alt="Element Plus Version">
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
0.0.1
```

## 相关技术

**搭建框架：**
- Vue：3.2.47
- Element-plus：2.3.2
- saas：1.61.0
- icon-park：1.4.2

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

## 账本接口

接口统一以 `/api/v1` 开头，由本地单用户服务提供。

| 方法与路径 | 用途 |
| --- | --- |
| `GET /wallet` | 返回 `{ revision, resources }`，供页面初始化与重新载入 |
| `GET /books`、`/categories`、`/tags`、`/records` | 读取账本、分账本分类、全局标签及交易记录 |
| `GET /accounts`、`/budgets`、`/reminders`、`/periodic-rules`、`/settings` | 读取账户与余额、预算、待还提醒、周期规则及偏好 |
| `PATCH /wallet` | 提交 `{ revision, changes, recordChanges }`，把一起变更的资源放在同一个事务里 |
| `POST /wallet/restore` | 提交 `{ revision, version: 1, resources }`，通过校验后原子恢复完整账本 |
| `POST /settings/reset` | 提交 `{ revision, confirm: "RESET" }`，清空本地业务数据与汇率缓存，返回初始快照 |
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

## 帮助

