# Repository Guidelines

## Project Structure & Module Organization

HuTao Wallet is a personal expense tracker built with Vue 3, TypeScript, Vite, and Element Plus. `src/main.ts` registers the app plugins, `src/router/index.ts` defines hash routes, and `src/views/Root.vue` provides the shared layout. Route pages live in `src/views/<feature>/index.vue`. Dashboard widgets and their sample data live in `src/views/main/components/`. Shared header and menu components live in `src/components/layout/`.

Pinia stores live in `src/store/`, the Axios client in `src/api/`, and the Mock.js entry point in `src/mock/`. Global styles live in `src/styles/` and `src/style.css`. Use `src/assets/` for imported fonts and icons and `public/` for static images such as `public/main.png`.

## Build, Test, and Development Commands

- `npm ci` installs dependencies from `package-lock.json`.
- `npm run dev` starts the Vite development server with hot reload.
- `npm run build` runs `vue-tsc` and creates a production bundle in `dist/`.
- `npm run preview` serves the production bundle locally after a build.

## Coding Style & Naming Conventions

Use Vue single-file components with `<script setup lang="ts">` for new views and widgets. Use two-space indentation in Vue templates and match the surrounding indentation and punctuation in existing TypeScript files. Keep TypeScript compatible with the repository's strict settings. Use PascalCase for widgets (`MonthlyExpenses.vue`), camelCase for data modules (`recordData.ts`), and `index.vue` for route entry points. Use `@/` for imports from `src/` across features. Prefer scoped SCSS for component-specific styles. The repository has no configured lint or formatting command.

## Testing Guidelines

The repository currently has no automated test suite or coverage target. Run `npm run build` and smoke-test the affected feature with `npm run dev`. For navigation changes, open the affected hash route directly and reload it. For dashboard changes, check the relevant chart, calendar, or totals with the bundled sample data.

## Commit & Pull Request Guidelines

Follow the recent commit history with a short, descriptive subject such as `feat：新增本月支出趋势面板` or `fix：修复按钮布局定位`. In pull requests, summarize the change, list the checks you ran, link related issues when available, and include screenshots for visible UI changes.
