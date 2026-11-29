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

开发模式将 `/api/v1` 转发给 `127.0.0.1:3000`。当前首页显示「业务接口待接入」，可请求 `/api/v1/__probe` 验证代理，预期收到 Fastify 的 JSON 404。按 Ctrl+C 停止服务。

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

演示产物写入 `dist-mock/`。`npm run build` 和 `npm run preview` 使用真实接口模式的产物。

## 帮助

