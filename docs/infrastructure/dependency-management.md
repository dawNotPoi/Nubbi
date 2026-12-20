# 依赖管理

[依赖用途清单](./dependencies.md) 记录各包的用途和维护约束。安装与升级时，按所属工作区核对 `package.json` 和锁文件。

## 工作区与安装

仓库包含两个独立的 pnpm 工作区。主工作区的 [pnpm-workspace.yaml](../../pnpm-workspace.yaml) 收录三个子项目。

- `client/`（nubbi-client，React + Vite）
- `server/`（nubbi-server，Express + tsx）
- `mcp/`（nubbi-mcp-server，MCP TypeScript SDK）

这三个子项目和根目录共用 [根锁文件](../../pnpm-lock.yaml)。根 `package.json` 负责开发命令、husky 和 commitlint。

公开博客 `blog/`（dawn-blog）使用 Vue 3、TypeScript 和 Vite SSR。它有自己的 [工作区配置](../../blog/pnpm-workspace.yaml) 和 [锁文件](../../blog/pnpm-lock.yaml)，可单独复制、安装和运行。根目录的博客快捷命令通过 `pnpm --dir blog` 调用独立工程。

在仓库根目录按需执行以下安装命令。只开发博客时执行第二条即可。

```bash
pnpm install --frozen-lockfile              # 主工作区
pnpm --dir blog install --frozen-lockfile   # 独立博客
```

以下快捷命令均在仓库根目录执行。

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 并行启动 client 和 server（MCP transport 按需单独启动） |
| `pnpm dev:client` / `pnpm dev:server` | 单独启动某一端 |
| `pnpm build:client` | 构建前端 |
| `pnpm build:mcp` | 构建 MCP Server |
| `pnpm lint:client` / `pnpm typecheck:server` | 代码检查 |
| `pnpm dev:blog` / `pnpm dev:blog:full` | 仅启动博客 / 同时启动博客和主服务 |
| `pnpm dev:all` | 启动 client、server 和博客 |
| `pnpm lint:blog` / `pnpm typecheck:blog` | 博客静态检查和 Vue 类型检查 |
| `pnpm build:blog` / `pnpm start:blog` | 构建博客浏览器端和 SSR 产物 / 启动生产服务 |

### 客户端与博客分别升级

React 类型由 `client/package.json` 的 `@types/react` 和 `@types/react-dom` 提供。升级时在客户端核对 React、React DOM、类型包和 JSX 兼容性。根目录和 Vue 博客均无需声明 React 类型。

博客要求 Node.js 22.12.0 及以上，使用 pnpm 10.12.4。升级博客依赖时，在 `blog/` 内更新声明和锁文件，检查 Vue、Vite、`@vitejs/plugin-vue`、`vue-tsc` 与 TypeScript 的兼容范围。运行 `pnpm lint`、`pnpm typecheck` 和 `pnpm build` 后，按[博客 PRD](../blog/PRD.md) 验证内容来源、服务端首屏和页面交互。

### 构建脚本白名单

pnpm 10 默认禁止依赖运行安装期构建脚本。根 `pnpm-workspace.yaml` 中的 `onlyBuiltDependencies` 已允许 `@parcel/watcher`、`@swc/core`、`esbuild` 三个包运行构建脚本，范围仅限主工作区。若安装时出现 `Ignored build scripts` 警告，在对应工作区核实脚本用途后再调整白名单。

## 设计纪律：为拆库留后路

client、server 与 mcp 未来可能拆成独立开源仓库，因此约定：

1. **不在 client / server / mcp 之间写跨目录 import**（包括 tsconfig path 指向其他子项目）。
2. **不添加 `workspace:*` 内部包依赖**，各子项目的 `package.json` 保持自洽。
3. 需要共享的逻辑（如 API 类型），在各自项目内维护副本，或届时再评估发布独立 npm 包。

只要守住以上纪律，拆库步骤就是：

1. 把 `client/`（或 `server/`）目录整体拷入新仓库；
2. 在新仓库执行 `pnpm install` 生成独立的 `pnpm-lock.yaml`；
3. 按需带走根目录的 husky / commitlint / CI 配置。

## 历史备注

- 2026-07-11：删除了未被任何代码引用的 `shared/meta-field-defs.ts`（早期重构计划遗留）；移除了 `pnpm-workspace.yaml` 中硬编码的旧机器 `storeDir`（`E:/learning/Nubbi/...`），回落到 pnpm 默认全局 store。改动 storeDir 后首次 `pnpm install` 会重新链接 node_modules，属预期行为。
