# 依赖用途清单

本文记录根目录及四个 workspace 的直接依赖：为什么引入、由谁使用、升级时需要一起检查什么。分类按当前 `package.json` 的声明位置记录，待核查不等于可以直接删除。

首次核对日期：2026-10-19。依据为各 workspace 的包配置、源码导入、构建配置、脚本及已安装包的 peer 声明；这是一份用途清单，不代表已经完成全量兼容性或无用依赖审计。

## 事实来源与维护方式

| 信息 | 唯一来源 |
| --- | --- |
| 直接依赖、版本范围、运行命令 | [根目录](../../package.json)、[client](../../client/package.json)、[server](../../server/package.json)、[mcp](../../mcp/package.json)、[nubbi-blog](../../nubbi-blog/package.json) 的 `package.json` |
| 具体解析版本与传递依赖 | [根锁文件](../../pnpm-lock.yaml) |
| workspace、override、安装脚本白名单 | [pnpm-workspace.yaml](../../pnpm-workspace.yaml) |
| 安装方式、拆库边界、历史升级验证 | [依赖管理](./dependency-management.md) |
| 业务行为及 UI 契约 | 对应模块 PRD、[UI 重构方案](../ui/rebuild-plan.md) |

- 新增、移除依赖，或改变依赖的用途、声明分类时，在同一 patch 中更新本清单。
- `dependencies` 用于运行时需要的包；`devDependencies` 用于构建、检查、开发工具和类型。服务端直接通过 `tsx` 启动，因此该 workspace 的 `tsx` 属于运行依赖。
- 无直接 import 不代表无用：CLI、CSS、类型声明、构建插件和 peer dependency 都可能是必需项。删除前同时检查源码、配置、脚本和相关包的 peer 声明。
- 从所属 workspace 的 `package.json` 删除直接依赖，再由 pnpm 更新根锁文件；不要手动删除锁文件中的传递依赖，也不要为了让锁文件变短强行覆盖上游版本。
- 不要求不同职责的 workspace 机械地使用相同版本；跨 workspace 约束与关联包兼容性见文末维护矩阵。

## 根目录（`package.json`）

根目录只承担开发编排，当前声明均为 `devDependencies`。

| 包 | 分类 | 用途与入口 | 维护约束 |
| --- | --- | --- | --- |
| `@commitlint/cli` | 提交工具 | `.husky/commit-msg` 执行提交信息校验 | 与 commitlint 配置和提示工具共同验证 |
| `@commitlint/config-angular` | 提交工具 | 提供项目 commitlint 的基础规则 | 保留项目 type、scope 与中文 subject 约定 |
| `@commitlint/prompt` | 提交工具 | 根 `config.commitizen.path` 指向的交互式提交提示 | 与 commitlint、Commitizen 配套维护 |
| `commitizen` | 提交工具 | 根 `commit` 脚本中的 `git-cz` 命令 | 不把交互式工具加入业务 workspace |
| `husky` | Git Hook | 根 `prepare` 脚本与 `.husky/` | 核对本地安装及 CI 的 Hook 执行环境 |
| `@types/react` | 类型 | 支持根虚拟依赖链中的 Next / React 类型解析 | 与博客的固定声明协调；详见依赖管理文档，不能仅因根目录没有 JSX 而删除 |

## 客户端（`client/package.json`）

基础组件架构固定为：`components/ui` 项目自有源码层 + Base UI 交互原语 + Tailwind 与语义 Token + Lucide 图标。它采用 shadcn 风格，不代表已完成官方 CLI 原样组件迁移。

### 运行依赖：应用、组件与状态

| 包 | 分类 | 用途与入口 | 维护约束 |
| --- | --- | --- | --- |
| `react`、`react-dom` | 应用框架 | `src/main.tsx`、组件渲染和 Portal | 使用兼容配对，检查类型包与 Vite 的 React 插件 |
| `react-router-dom` | 路由 | `src/Route.tsx`、页面导航和路由参数 | 保留现有路由、鉴权和返回路径语义 |
| `@base-ui/react` | UI 交互 | `src/components/ui/` 中的 Button、菜单、Dialog、Sheet 等 | 主客户端唯一基础控件交互库；升级后检查键盘、焦点、Portal 与移动端 Sheet |
| `class-variance-authority` | 样式工具 | `components/ui/button.tsx` 的 variant、size 类名组合及类型推导 | 保持共享 Button 的调用接口 |
| `clsx` | 样式工具 | `src/lib/utils.ts` 及业务组件的条件类名 | 与 `tailwind-merge` 分工，条件拼接不等于 Tailwind 冲突处理 |
| `tailwind-merge` | 样式工具 | `src/lib/utils.ts` 中的 Tailwind 类名合并 | 随 Tailwind 大版本核对，并保留项目自定义语义类的合并规则 |
| `lucide-react` | 图标 | 导航、工具栏和业务状态图标 | 保持统一图标语言；安装类型约束见 workspace 的 `packageExtensions` |
| `@dnd-kit/core` | 笔记拖拽 | `components/layout/sidebar/NoteDnd/` 与 `NoteMenu/NoteTree.tsx` | 保留目录移动、放置判定和悬停展开；不替代移动端的移动操作路径 |
| `jotai` | UI 状态 | `src/store/atom/` 与 `AppProvider.tsx` | 与 Jotai 扩展的 peer 范围共同核对 |
| `jotai-family` | 状态工具 | `src/store/atom/uploadTaskAtom.ts` 中按键管理 atom | 与 Jotai 配套，检查上传任务状态的创建和清理 |
| `jotai-tanstack-query` | 状态桥接 | Query / Mutation atom 与 `AppProvider.tsx` | 同时满足 Jotai、React Query、Query Core 的 peer 约束 |
| `@tanstack/react-query` | 服务端状态 | 查询、变更、缓存及 `src/utils/queryClient.ts` | 与 Query Core 配套；保留账号隔离、缓存回滚与失效语义 |
| `@tanstack/query-core` | 必需 peer | `jotai-tanstack-query` 明确要求的核心依赖 | 没有直接源码导入仍需保留，并与 React Query 的解析版本协调 |
| `better-auth` | 认证 | `src/lib/auth/auth-client.ts` | 与服务端认证契约及 API Key 插件共同维护 |
| `@better-auth/api-key` | 认证插件 | 认证客户端的 API Key 能力 | 与 Better-Auth 核心和插件要求的 peer 范围共同核对 |
| `@better-auth/utils` | 必需 peer | Better-Auth 插件依赖的工具包 | 不能按 import 数量删除；当前兼容性问题见文末 |
| `bson` | 笔记标识 | `src/api/note.ts` 创建 MongoDB ObjectId | 当前草稿、乐观缓存与保存流程提前使用该 ID；改变生成方式前需更新笔记方案 |
| `dayjs` | 日期 | 会议日期、笔记时间与文件时间展示 | 核对插件、中文 locale 和本地时间转换 |
| `uuid` | 任务标识 | `hooks/upload/useGlobalUpload.ts` 生成上传相关标识 | 与笔记使用 ObjectId 的职责不同；替换前核对调用方 |

### 运行依赖：笔记编辑器

下列 Tiptap 包属于同一编辑器依赖组；不能仅看顶层包的版本号，还要检查锁文件中实际解析到的扩展与 peer。

| 包 | 分类 | 用途与入口 | 维护约束 |
| --- | --- | --- | --- |
| `@tiptap/core` | 编辑器核心 | 自定义扩展、命令与编辑器类型 | 与 React 绑定、ProseMirror 适配和扩展共同升级 |
| `@tiptap/react` | React 绑定 | `components/editor/tiptap/`、React NodeView 和浮动菜单 | 核对 React、Core、PM 及拖拽扩展的 peer |
| `@tiptap/pm` | ProseMirror 适配 | 图片、粘贴、快捷键等自定义编辑行为 | 统一从 Tiptap 的 PM 入口使用编辑器状态与事务类型 |
| `@tiptap/starter-kit` | 基础扩展集 | `Tiptap/extensions/index.ts` 的正文编辑能力 | 保留对默认 codeBlock 的关闭，避免与自定义代码块重复注册 |
| `@tiptap/extensions` | 扩展集合 | 占位提示等基础扩展 | 核对实际导出的扩展 API |
| `@tiptap/markdown` | Markdown | 笔记 Markdown 的解析与序列化 | 保留正文持久化格式和往返转换语义 |
| `@tiptap/extension-image` | 图片扩展 | `Tiptap/extensions/image/` 的自定义图片节点 | 与图片上传、尺寸调整和 NodeView 共同验证 |
| `@tiptap/extension-table` | 表格扩展 | `TableKit`、表格节点及工具菜单 | 检查表格内容转换、选区与列宽调整 |
| `@tiptap/extension-code-block-lowlight` | 代码块 | 自定义代码块的基础扩展 | 与 Code Block、Lowlight 的 peer 及配置共同核对 |
| `@tiptap/extension-code-block` | 编辑器配套依赖 | 代码块扩展组的基础依赖 | 按 Lowlight 扩展的依赖 / peer 要求维护，不能因只看到 Lowlight 导入就直接删除 |
| `lowlight` | 代码高亮 | `Tiptap/extensions/code-block/` 的语言注册与高亮 | 保留项目的语言别名与 Mermaid 语言注册 |
| `@tiptap/extension-mathematics` | 数学公式 | `Mathematics` 的行内及块级公式节点 | 与 KaTeX 配套验证公式编辑与渲染 |
| `katex` | 公式渲染 | 数学扩展渲染，以及编辑器导入的 KaTeX CSS | 同时保留渲染依赖和字体 / 样式资源 |
| `@tiptap/extension-drag-handle-react` | 编辑器拖拽 | `Tiptap/index.tsx` 的块拖动手柄 | 检查锁文件中的 Drag Handle、Node Range 等传递扩展；当前有 peer 警告 |
| `@tiptap/suggestion` | 编辑建议 | `Tiptap/extensions/slash-command/` 的斜杠菜单 | 与编辑器选区、键盘处理和浮层关闭行为共同验证 |
| `mermaid` | 图表渲染 | 代码块内的 Mermaid 预览 | 保留源码与渲染切换，关注按需加载和渲染配置 |

### 运行依赖：文件与会议

| 包 | 分类 | 用途与入口 | 维护约束 |
| --- | --- | --- | --- |
| `jszip` | 文件解析 | `FilePreviewModal.tsx` 解压 PPTX，提取每页文本 | 当前提供文字预览，不代表还原幻灯片排版 |
| `mammoth` | Word 预览 | `FilePreviewModal.tsx` 将 DOCX 转为 HTML | 样式可能简化；保留现有文件访问与预览处理边界 |
| `xlsx` | 表格预览 | 工作簿解析、工作表切换和 HTML 预览 | 核对支持格式、解析行为与上游维护来源 |
| `spark-md5` | 文件摘要 | `src/lib/upload/hashWorker.ts` 的上传文件摘要 | 与上传分片、去重流程及 Worker 打包共同验证 |
| `simple-peer` | WebRTC | `src/views/MeetingRoom/components/MeetingSession/rtc/` 的媒体点对点连接 | 保留协商、ICE 和销毁逻辑；Vite 仍配置其浏览器入口别名 |
| `socket.io-client` | 实时通信 | 会议连接、信令与 ack 请求 | 与服务端 Socket.IO 的协议兼容性共同验证 |
| `@types/simple-peer`、`@types/spark-md5` | 类型，当前列在运行依赖 | 为上述两个库补充 TypeScript 声明 | 类型确有用途；是否迁入开发依赖见待核查项 |

### 开发依赖

| 包 | 分类 | 用途与入口 | 维护约束 |
| --- | --- | --- | --- |
| `vite` | 构建与开发 | `dev`、`build`、`preview` 脚本和 `vite.config.ts` | 与 React SWC、Tailwind 插件及 Node 运行环境共同核对 |
| `@vitejs/plugin-react-swc` | React 编译 | `vite.config.ts` 的 React 编译插件 | 满足 Vite peer 约束，检查开发刷新和生产构建 |
| `code-inspector-plugin` | 开发定位 | `vite.config.ts` 配置源码定位能力 | 检查开发注入与生产构建行为 |
| `tailwindcss`、`@tailwindcss/vite` | 样式构建 | `src/index.css`、`tailwind.config.js` 与 Vite 插件 | 配套维护，保留语义 Token 与现有 CSS 层顺序 |
| `@tailwindcss/typography` | 正文排版 | `tailwind.config.js` 的正文排版插件 | 核对 Tailwind 兼容范围和内容区样式 |
| `postcss` | CSS 工具，待核查 | 当前直接声明；Vite 自身也依赖 PostCSS | 未发现客户端独立 PostCSS 配置或直接 API 调用，需确认直接声明是否仍必要 |
| `typescript` | 类型检查 | `build:script` 中的 `tsc -b` | 与 typescript-eslint、类型包和 tsconfig 的目标环境共同维护 |
| `@types/node`、`@types/react`、`@types/react-dom` | 类型 | Node 配置、React 与 React DOM 类型 | 核对运行环境和框架版本，避免同一 JSX 出现不兼容类型实例 |
| `eslint`、`@eslint/js` | 静态检查 | `lint` 脚本与 `eslint.config.js` | 与全部 ESLint 插件及配置的 peer 范围共同验证 |
| `typescript-eslint` | TS 静态检查 | `eslint.config.js` 的 TypeScript 解析与规则 | 同时满足 TypeScript 与 ESLint 的兼容范围 |
| `eslint-plugin-react-hooks` | React 检查 | Hooks、Effect 和 ref 等规则 | 规则升级后全量检查，不能通过关闭规则掩盖新回归 |
| `eslint-plugin-react-refresh` | 开发刷新检查 | React Fast Refresh 的导出约束 | 与项目组件导出方式及 Vite 插件共同核对 |
| `globals` | 静态检查配置 | 为 ESLint 声明浏览器全局变量 | 仅提供环境描述，不是浏览器运行时依赖 |

## 主服务端（`server/package.json`）

### 运行依赖

| 包 | 分类 | 用途与入口 | 维护约束 |
| --- | --- | --- | --- |
| `express` | HTTP 服务 | `app/index.ts`、路由与中间件 | 核对 Express 类型及错误处理中间件契约 |
| `cors` | 跨域 | `app/index.ts` 的 HTTP Origin 控制 | 保留配置中的可信来源范围 |
| `dotenv` | 配置加载 | `app/lib/env.ts` 加载服务与 TURN 环境文件 | 保留已有配置优先级和密钥隔离边界 |
| `zod` | 请求校验 | `app/routes/`、环境变量与 Socket payload Schema | 业务统一使用 `zod/v3`，不照搬 MCP 的 v4 入口 |
| `mongoose` | 数据模型 | `app/models/` 与模型操作 | 与 MongoDB 驱动、Schema 和索引行为共同验证 |
| `mongodb` | 数据库驱动 | Better-Auth 数据库接入、索引与迁移脚本 | 受根 workspace override 约束；核对 Mongoose / 认证适配器兼容性 |
| `better-auth` | 认证 | `app/lib/auth.ts`、session 与认证接口 | 与数据库适配器、API Key 插件、客户端认证契约共同维护 |
| `@better-auth/api-key` | 认证插件 | `app/lib/auth-plugins.ts`、凭据解析与 API Key 管理 | 核对 Better-Auth Core、Utils 等 peer 范围 |
| `@better-auth/utils` | 必需 peer | 认证插件的配套工具依赖 | 服务端声明需满足实际插件要求，不能用客户端不兼容的范围直接替换 |
| `jose` | 签名与令牌 | 会议访问令牌与认证 JWT 校验 | 保留签名算法、有效期、受众及 issuer 校验语义 |
| `@aws-sdk/client-s3`、`@aws-sdk/s3-request-presigner` | 对象存储 | 私有 Bucket、分片生命周期、预签名直传及读取 | Compose 默认部署 RustFS，分别验证内网操作与浏览器签名地址 |
| `multer` | 上传解析 | `routes/image/index.ts` | 核对文件大小限制、临时文件处理和错误映射；关注升级兼容性 |
| `nodemailer` | 邮件 | `app/lib/email.ts` 的验证码与认证邮件 | 核对运行时、SMTP 行为及类型声明兼容性 |
| `socket.io` | 实时通信 | `app/socket/` 的会议与用户连接 | 与客户端信令协议、重连认证和 ack 契约共同验证 |
| `winston` | 日志 | `app/common/logger.ts` | 保留脱敏、日志级别与生产输出规则 |
| `tsx` | 运行入口 | `start`、`dev` 和认证管理脚本直接执行 TypeScript | 属于当前生产启动链路，不能机械迁入开发依赖 |

### 开发依赖

| 包 | 分类 | 用途与入口 | 维护约束 |
| --- | --- | --- | --- |
| `typescript` | 类型检查 | `typecheck` 脚本的 `tsc --noEmit` | 保留服务端自身 tsconfig 与运行方式 |
| `nodemon` | 开发重启 | `dev` 脚本中监视源码并调用 tsx | 仅开发期需要 |
| `ts-node` | 另一 TS 执行工具，待核查 | `tsconfig.json` 仍保留其配置，但当前启动脚本使用 tsx | 删除前核查外部运维命令及配置，不能只删除包而保留无效配置 |
| `@types/express`、`@types/node` | 类型 | HTTP 与 Node 环境声明 | 与 Express、Node 环境配套 |
| `@types/multer`、`@types/nodemailer` | 类型 | 图床上传与邮件接口声明 | 随对应运行包核对类型兼容性 |
| `@types/body-parser` | 类型，待核查直接声明 | 当前声明存在；Express 类型链也涉及 body-parser | 未发现独立 body-parser 调用，需区分传递类型需求和直接声明必要性 |

## MCP（`mcp/package.json`）

MCP 是独立 workspace，只通过主服务 API 操作业务数据，不直接连接数据库。

| 包 | 当前声明 | 分类 / 用途与入口 | 维护约束 |
| --- | --- | --- | --- |
| `@modelcontextprotocol/sdk` | 运行依赖 | MCP 工具、资源及 stdio / Streamable HTTP transport | 核对协议行为、Schema 转换与 transport API |
| `express` | 运行依赖 | `src/transport/http.ts` 的 HTTP transport | 与 SDK 的 HTTP 接入和 Express 类型共同验证 |
| `zod` | 运行依赖 | `src/schemas/` 的工具参数和协议 Schema | 此 workspace 明确使用 `zod/v4`；与主服务端的 v3 入口不同，见源码中的 SDK 兼容说明 |
| `typescript` | 开发依赖 | `build` 与 `typecheck` 脚本 | 检查 ESM 输出及 Node 引擎要求 |
| `tsx` | 开发依赖 | 开发入口和现有脚本执行器 | 生产运行的是编译后的 JS，因此分类与主服务端不同 |
| `@types/express`、`@types/node` | 开发依赖 | HTTP transport 和 Node 类型 | 与 Express、Node 和 SDK 的兼容范围共同核对 |

## 博客（`nubbi-blog/package.json`）

公开阅读站点独立使用 Next.js 和 Markdown 渲染链。它的浮层、正文渲染依赖有独立用途，不应因主客户端采用 Base UI / Tiptap 就直接删除。

### 运行依赖

| 包 | 分类 | 用途与入口 | 维护约束 |
| --- | --- | --- | --- |
| `next` | Web 框架 | `src/app/` 的 App Router、页面与 API Route | 与 React、React DOM、Node 环境及 Next ESLint 配置共同维护 |
| `react`、`react-dom` | 渲染 | 页面组件、交互与图片 Portal | 满足 Next 支持范围，检查根目录和博客的 React 类型解析 |
| `@floating-ui/react` | 浮层 | 富链接卡片及 `use-link-popover.ts` | 负责博客浮层定位与交互；与主客户端基础控件体系隔离 |
| `lucide-react` | 图标 | 博客页面和交互控件 | 保持图标视觉语言，核对 React peer |
| `react-markdown` | 正文渲染 | `features/blog/components/markdown.tsx` | 与 remark / rehype 插件、自定义渲染器共同验证 |
| `remark-gfm` | Markdown 扩展 | 表格、任务列表等 GFM 解析 | 同时用于正文渲染与内容解析，核对插件 API |
| `remark-parse` | Markdown 解析 | `features/blog/markdown/content.ts` | 与 Unified 及 AST 类型共同维护 |
| `unified` | 内容处理 | 组织 Markdown AST 解析管线 | 核对 remark 插件与类型契约 |
| `rehype-highlight` | 代码高亮 | 正文渲染管线中的代码高亮 | 与 React Markdown 的渲染配置共同验证 |
| `mermaid` | 图表渲染 | Markdown 中的 Mermaid 图表 | 与浏览器端加载、自定义渲染器共同验证 |
| `htmlparser2` | 链接预览 | `links/server/parse-page.ts` 提取页面信息 | 与抓取结果的解析边界共同维护 |
| `ipaddr.js` | 地址检查 | `links/server/public-address.ts` 判断目标 IP | 保留链接预览的地址安全校验 |
| `server-only` | 服务端边界 | 配置、API 请求与链接预览服务的导入标记 | 防止服务端模块被误引入浏览器组件 |
| `zod` | 配置与契约 | 配置、公开 API 响应及链接预览契约校验 | 保留该 workspace 当前使用的 API 入口，独立于主服务端业务 Schema |

### 开发依赖

| 包 | 分类 | 用途与入口 | 维护约束 |
| --- | --- | --- | --- |
| `tailwindcss`、`@tailwindcss/postcss` | 样式构建 | `postcss.config.mjs`、`src/app/globals.css` | 配套升级；博客使用 PostCSS 入口，客户端使用 Vite 入口 |
| `typescript` | 类型检查 | `next typegen` 后执行 `tsc --noEmit` | 与 Next、typescript-eslint 依赖链共同核对 |
| `eslint`、`eslint-config-next` | 静态检查 | `eslint.config.mjs` 与 `lint` 脚本 | 核对 Next 配置及传递插件的 peer / 实际运行兼容性 |
| `@types/react`、`@types/react-dom`、`@types/node` | 类型 | React、Portal 与 Next 服务端类型 | 根目录与博客的 React 类型约束见依赖管理文档 |
| `@types/mdast` | Markdown AST 类型，待核查直接声明 | 提供 mdast 声明；当前未发现源码显式从 mdast 导入类型 | 删除前核对 Unified / remark 的传递类型解析与博客类型检查 |

## 关联维护矩阵

| 依赖组 | 一起检查的内容 | 边界 |
| --- | --- | --- |
| React / React DOM / 类型包 | 框架支持范围、JSX 类型、Portal、Next 类型解析 | 根目录与博客的类型约束有明确历史原因；不强制所有 workspace 的全部类型包同版 |
| Base UI / Tailwind / 样式工具 | 基础控件接口、类名合并、Token、focus、Portal、移动 Sheet | 主客户端保留唯一共享控件层 |
| Tiptap / PM / 扩展 / Lowlight / KaTeX | 锁文件真实解析、peer、Markdown 往返、选区、拖拽、表格与公式 | 不只改顶层范围而忽略传递扩展 |
| Better-Auth / API Key / Utils / 数据库接入 | 两端认证契约、插件 peer、数据库适配器及索引 | 兼容性优先于统一显示版本号 |
| Jotai / Jotai 扩展 / React Query / Query Core | peer、共享 QueryClient、账号隔离与缓存更新 | Query Core 是明确的 peer 需求 |
| MongoDB / Mongoose | 根 override、驱动 API、认证接入与模型操作 | override 的唯一来源为 workspace 配置 |
| Socket.IO 客户端 / 服务端 | 信令协议、ack、重连与认证恢复 | 需要协议兼容，不机械要求声明字符串相同 |
| TypeScript / ESLint / 配置和插件 | 各 workspace 支持范围、tsconfig、启用规则与实际检查结果 | 博客历史受阻版本的验证记录见依赖管理文档 |
| 构建器 / 插件 / Node / 原生构建包 | Vite 或 Next 的支持范围、安装脚本及编译产物 | 构建脚本白名单与 packageExtensions 统一在 workspace 配置维护 |

## 已知遗留与待核查项

以下为首次核对时的记录，后续处理时先更新对应方案及本节，再修改依赖或代码；本清单本身不宣称这些问题已修复。

| 项目 | 已有证据 / 影响 | 后续核查与完成条件 |
| --- | --- | --- |
| 客户端 Better-Auth Utils 的 peer 冲突 | pnpm 更新锁文件时，Core / API Key 对 Utils 报出不满足 peer 范围的警告；客户端和服务端声明不同 | 对照实际插件要求选择兼容组合，检查两端认证流程并确认警告消失 |
| Tiptap 拖拽扩展的 peer 冲突 | 顶层 React Drag Handle 与锁文件解析出的 Drag Handle、Node Range 等子包不满足部分 peer 约束 | 按整个扩展组处理，检查代码块 / 图片拖拽与编辑行为，确认 peer 兼容 |
| 客户端类型检查与 lint 基线 | 前一轮组件清理时，默认类型检查有三处 `.at()` 与 ES2020 lib 配置不匹配；全量 lint 有 Hooks / Effect / ref 等错误。生产构建和组件定向 lint 通过不能替代全量通过 | 按各自职责修复并重跑默认命令；记录新结果后更新本项，不通过关闭规则或临时 lib 参数宣称已修复 |
| 客户端 `postcss` 的直接声明 | Vite 已包含 PostCSS 依赖，客户端无独立 PostCSS 配置或直接调用证据 | 核对构建链后评估移除直接声明，保留上游仍需要的传递依赖 |
| 客户端两个 `@types/*` 列在运行依赖 | Simple Peer / Spark MD5 的类型存在真实用途，但当前分类为 `dependencies` | 评估迁入 `devDependencies`，检查构建与类型解析；不直接删除类型能力 |
| 客户端 `serve` 脚本 | 脚本指向的 `src/server/fileServer.ts` 当前不存在，调用的 tsx 也未由客户端直接声明 | 确认该命令是否仍有需求，再更新脚本和必要声明，不能依赖其他 workspace 的偶然安装结果 |
| 服务端 `ts-node` 与 tsx 并存 | 当前运行脚本使用 tsx，但 tsconfig 仍有 ts-node 配置 | 确认运维及外部命令后，决定保留或同时清理包和配置 |
| 直接类型依赖的必要性 | 服务端 `@types/body-parser`、博客 `@types/mdast` 未发现直接类型导入，但类型可能经依赖链使用 | 对照声明链、独立安装和类型检查后再决定是否保留直接声明 |
| 主服务端邮件类型兼容性 | Nodemailer 与其类型包单独声明，不能由包名相同推断支持范围一致 | 核对运行包是否内置类型及现有类型包支持范围，再运行服务端类型检查 |
| 技术栈文档与包配置口径 | 基础设施 PRD 等旧版本表中的 Vite、React Router 口径与当前包配置不一致 | 核对既有升级记录后统一文档约束；具体实际版本始终查 package.json / 锁文件 |

## 验证入口

文档维护时核对清单覆盖与链接即可。调整真实依赖时，根据影响的 workspace 执行下列现有命令，并单独记录失败与既有基线问题。

| 范围 | 命令 |
| --- | --- |
| 锁文件与声明一致性 | 根目录 `pnpm install --frozen-lockfile` |
| Client 类型 / lint / build | `pnpm --dir client exec tsc -b`、`pnpm lint:client`、`pnpm build:client` |
| Server 类型 | `pnpm typecheck:server` |
| MCP 类型 / build | `pnpm --dir mcp typecheck`、`pnpm build:mcp` |
| Blog 类型 / lint / build | `pnpm typecheck:blog`、`pnpm lint:blog`、`pnpm build:blog` |

检查通过后仍需按改动覆盖真实功能：UI 依赖检查桌面 / 移动端交互，编辑器依赖检查编辑与保存，认证依赖检查认证流程，文件和会议依赖检查各自业务链路。不得把文档覆盖、构建成功或单项检查通过表述为全产品验收通过。
