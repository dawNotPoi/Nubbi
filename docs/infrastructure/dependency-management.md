# 依赖管理

包的用途、所属 workspace、关联维护约束和待核查项统一记录在 [依赖用途清单](./dependencies.md)。本文维护安装与升级流程；具体版本以各 `package.json` 和根 `pnpm-lock.yaml` 为准。

## 现状架构

本仓库是 **pnpm workspace monorepo**，由 `pnpm-workspace.yaml` 收录四个子项目：

- `client/`（nubbi-client，React + Vite）
- `server/`（nubbi-server，Express + tsx）
- `mcp/`（nubbi-mcp-server，MCP TypeScript SDK）
- `nubbi-blog/`（公开博客与阅读站点，Next.js App Router）

锁文件只有根目录一份 `pnpm-lock.yaml`；根 `package.json`（nubbi）不含业务依赖，只承担开发期编排：workspace 聚合安装、`pnpm --filter` 脚本、husky / commitlint。

## 一键安装

```bash
pnpm install   # 在仓库根目录执行，安装根目录及四个 workspace 的依赖
```

常用编排脚本（均在根目录执行）：

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 并行启动 client 和 server（MCP transport 按需单独启动） |
| `pnpm dev:client` / `pnpm dev:server` | 单独启动某一端 |
| `pnpm build:client` | 构建前端 |
| `pnpm build:mcp` | 构建 MCP Server |
| `pnpm lint:client` / `pnpm typecheck:server` | 代码检查 |

### 工作区级 `@types/react`（不要删、不要拆成两个版本）

根 `package.json` 与 `nubbi-blog` 的 `devDependencies` 固定同一份 `@types/react` 版本。这不是多余依赖：

- Next.js 的 `dist/client/link.d.ts` 用 `import React from 'react'`，该文件位于 `node_modules/.pnpm/next@…/` 下，向上查找 `node_modules/@types/react` 时命不中 pnpm 的虚拟 store，只能靠仓库根目录的 `node_modules/@types/react`。
- 找不到时 `React` 退化成 `any`，`Link` 的 props 全部失去类型（`skipLibCheck` 会隐藏库内错误，只留下业务侧的 `TS7006 Parameter implicitly has an 'any' type`），`pnpm --filter nubbi-blog typecheck` 与 `next build` 都会失败。
- 若两处 `@types/react` 版本不一致（曾出现 19.2.17 / 19.2.18），React 类型会出现两份实例，报 `Two different types with this name exist`。

改动 React 类型版本时，必须同时更新根目录与 `nubbi-blog` 的固定版本并重跑 `pnpm --filter nubbi-blog typecheck` + `build`。`client` 有自己的 `@types/react` 声明，升级时也需核对 React、React DOM 与类型包的兼容性，避免同一份 JSX 使用两份不兼容的 React 类型。

### nubbi-blog 依赖升级边界（2026-09-22）

blog 依赖采用**精确版本声明**，升级需要显式改版本号。下表保留 2026-09-22 的升级验证记录，不代表当前 npm 最新版本；再次升级时重新核对上游 peer 范围与实际运行结果。

| 包 | 当时保留版本 | 当时评估版本 | 当时阻碍 |
| --- | --- | --- | --- |
| `typescript` | 6.0.3 | 7.0.2 | `typescript-eslint` 最新稳定 8.70.1 的 peer 是 `typescript >=4.8.4 <6.1.0`；装 TS 7 后 `eslint` 直接崩（`Cannot read properties of undefined (reading 'Cjs')`）。TS 7.0.2 本身能让 `next typegen && tsc --noEmit` 与 `next build` 通过 |
| `eslint` | 9.39.5 | 10.11.0 | `eslint-config-next 16.3.6` 依赖链里的 `eslint-plugin-react 7.37.5`、`eslint-plugin-import 2.32.0`、`eslint-plugin-jsx-a11y 6.10.2` peer 只写到 `eslint ≤9`，在 ESLint 10 下 `detectReactVersion` 运行时崩 |

升级这两项前先确认上游 peer 范围已放开（`npm view typescript-eslint peerDependencies`、`npm view eslint-plugin-react peerDependencies`），再重跑 `typecheck` + `lint` + `build`。

### 构建脚本白名单

pnpm 10 默认禁止依赖运行安装期构建脚本。`pnpm-workspace.yaml` 中的 `onlyBuiltDependencies` 已允许 `@parcel/watcher`、`@swc/core`、`esbuild` 三个含原生二进制的包运行构建脚本；如果后续新增此类依赖（安装时出现 `Ignored build scripts` 警告），需同步把包名加进该列表。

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
