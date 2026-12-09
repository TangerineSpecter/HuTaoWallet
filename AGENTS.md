# 仓库开发指南（AGENTS.md）

## 项目结构与模块划分

HuTao Wallet（胡桃钱包）是一款基于 Vue 3、TypeScript、Vite 与 Pinia 构建的个人财务与记账应用。`src/main.ts` 负责注册全局插件与样式，`src/router/index.ts` 定义 Hash 路由，`src/views/Root.vue` 提供全局应用外壳与响应式导航框架。各路由页面位于 `src/views/<feature>/index.vue`；首页工作台组件与示例数据位于 `src/views/main/components/`；全局顶部导航、移动端底部栏与「记一笔」弹出卡片位于 `src/components/layout/`。

Pinia 状态管理位于 `src/store/`（其中 `src/store/ledger.ts` 维护首页与快捷记账的响应式账本状态），Axios 客户端位于 `src/api/`，Mock 模式判定入口位于 `src/mock/`，后端服务位于 `server/` 工作区。全局样式与设计令牌位于 `src/styles/`（核心令牌见 `src/styles/design-tokens.scss`）。字体与 SVG Symbol 图标放在 `src/assets/`，静态图片（如 `public/fire_logo.png`）放在 `public/`。

## 设计规范

- 所有界面视觉、色彩令牌、布局规范与交互控件标准，**统一参考 [DESIGN.md](./DESIGN.md)**。
- **核心硬性约束**：
  - 首页与公共外壳采用**纯亮色清瓷风格**，禁止在首页及外壳组件中引入或使用 Element UI / Element Plus。
  - **四类交易数值颜色必须保持全局一致**：支出 `#E8807B`、收入 `#6CDFB7`、转账 `#6D59FE`、还款 `#4CA4FF`。
  - 下拉选择框与日历/时间选择器必须使用符合 `DESIGN.md` 规范的定制组件，禁止裸用浏览器原生 `<select>` 与 `<input type="date">` 弹出面板。

## SQL 与数据处理规范

新增或修改数据库查询、账本资源读写、迁移、批处理及备份恢复时，遵循 [SQLite SQL 与批处理规范](./docs/SQLite-SQL与批处理规范.md)。评审时核对实际扫描范围、JSON 处理量、写事务范围和验证结果。

## 构建、运行与开发命令

- `npm ci`：根据 `package-lock.json` 安装依赖。
- `npm run dev`：启动标准 Vite 开发服务器（连接本地 API 代理）。
- `npm run dev:mock`：以 Mock 模式启动开发服务器（使用内置示例数据直接预览各功能页）。
- `npm run dev:full`：同时启动 `server` 后端与前端开发服务器。
- `npm run build` / `npm run build:web`：运行 `vue-tsc` 类型检查并构建生产产物到 `dist/`。
- `npm run build:mock`：运行类型检查并构建 Mock 静态产物到 `dist-mock/`。
- `npm run preview` / `npm run preview:mock`：本地预览构建后的生产包。

## 代码风格与命名规范

- 新页面与功能组件统一使用 Vue 单文件组件及 `<script setup lang="ts">`。
- Vue 模板使用 2 空格缩进，TypeScript 代码风格与现有文件保持一致，并严格通过 `vue-tsc` 严格模式检查。
- 命名规范：业务组件使用大驼峰 PascalCase（如 `MonthlyExpenses.vue`），数据与工具模块使用小驼峰 camelCase（如 `recordData.ts`），路由入口页面使用 `index.vue`。
- 跨目录引用统一使用 `@/` 别名指向 `src/`。组件私有样式优先使用 `<style scoped lang="scss">`，并复用 `design-tokens.scss` 中定义的 `--ht-*` CSS 变量。仓库当前未配置统一的 Lint 或格式化命令。

## 测试与验收指南

仓库目前暂无自动化测试套件或覆盖率指标。每次改动后至少执行以下验证：
1. 运行 `vue-tsc --noEmit` 与 `npm run build:mock`（或 `npm run build:web`）确保零类型与构建报错。
2. 通过 `npm run dev:mock` 启动本地服务进行冒烟测试：
   - 路由或导航改动：直接访问并刷新对应 Hash 路由，同时检查桌面端顶栏与移动端（≤860px）底部导航。
   - 首页或记账弹窗改动：核对收支四色数值一致性、趋势双曲线与环形图联动、日历日期筛选及「记一笔」新增记录后的实时汇总更新。

## 提交与 Pull Request 规范

- 提交信息遵循现有仓库风格，使用简明扼要的中文前缀与描述，例如 `feat：新增本月支出趋势面板`、`fix：修复按钮布局定位`。
- 提交 PR 时请概述改动内容、列出执行过的构建与自测命令、关联相关 Issue，涉及可见 UI 变更时请附带界面截图。
