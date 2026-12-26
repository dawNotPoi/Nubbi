# 基础设施模块 PRD

<!-- nubbi-workflow:start -->
## 项目开发工作流（2026-12-15）

按[开发工作流](./agent-tools.md)在现有任务入口接入外部参考资料和开发工具。仅本项目生效，保留原有 Skill、品牌、画板、审查和提交约定。外部 Skill 放在独立目录，按任务读取，不注册全局触发器。仅为本项目启动的 Codex 追加缺少的 MCP，复用已有服务，不改用户配置。安装记录需要包含版本、文件归属和完整性信息。提供一条命令卸载全部新增安装与接入代码，保留原有配置、无关编辑及交接记录。

<!-- nubbi-workflow:end -->
## 项目绘图（2026-12-15）

新图沿用用户当前选择的绘图工具和格式。移除仓库内原有手绘生成器、字体构建及导出命令，保留已归档的源图、预览和离线白板。业务端的图表显示和新版开发工作流的绘图入口继续独立使用。

## 客户端目录职责整理（2026-12-16）

本轮以[客户端目录职责整理方案](./client-directory-plan.md)为准：移除顶层 `component/` 和 `features/`；页面专属内容归入 `views/<page>/`，共享组件、React Hook 和非 UI 能力分别归属 `components/`、`hooks/`、`lib/`。现有请求与状态职责保持在 `api/`、`store/`，不改变产品交互和业务契约。

## 2026-09-28 列表分页

本轮列表参数、返回结构与调用方迁移以[分页方案](../infrastructure/list-pagination-plan.md)为准，覆盖下文冲突的历史数组返回约定；权限与 UI 样式不变。

## 模块概述

项目的基础设施层，包含中间件、共享组件、状态管理、API 层、实时通信。所有业务模块都依赖此层。

**涵盖**: 服务端中间件/common/lib/socket + 客户端 store/api/hooks/components/lib（共享部分）

## 依赖清单与维护入口

- [依赖用途清单](./dependencies.md)：按根目录及四个 workspace 记录直接依赖的分类、真实用途、关联升级约束和待核查项。新增、移除依赖或改变用途时同步更新。
- [依赖管理](./dependency-management.md)：维护 pnpm 安装方式、工作区边界、类型解析约束及历史升级验证记录。
- 具体版本与解析结果分别以各 `package.json`、根 `pnpm-lock.yaml` 为准；workspace 全局约束以 `pnpm-workspace.yaml` 为准，清单不重复维护版本表。

---

## 服务端基础设施

### 中间件

| 文件 | 导出 | 用途 |
|------|------|------|
| `middleware/session.ts` | `requireAuth` | Session/JWT/API Key 解析，注入用户信息到 `req` |
| `middleware/validator.ts` | `validate`, `validateQuery`, `validateParams` | Zod schema 验证 |
| `middleware/common.ts` | `asyncHandler` | 异步错误自动捕获（替代 try-catch） |
| `middleware/common.ts` | `errorHandler` | 全局错误处理，统一错误响应格式 |

### 核心库

| 文件 | 用途 |
|------|------|
| `lib/db.ts` | MongoDB/Mongoose 连接，默认数据库 `Nubbi` |
| `lib/env.ts` | 环境变量 Zod 校验，类型安全 |
| `lib/auth.ts` | Better-Auth 完整配置 |
| `lib/email.ts` | 邮件发送服务 |
| `common/logger.ts` | 统一日志（winston，含颜色格式化） |

### 实时通信

仓库使用独立 `turn/` 管理 coturn。Compose 的 `meeting` profile 可单独启动 TURN；存在 `turn/.env` 时后端部署同时启动该服务。后端和 coturn 共用这份专用配置，不向 coturn 注入数据库、OAuth 等其他密钥。配置及 TLS 私钥不入库、不进入发布包，滚动替换发布目录时保留服务器现有文件。本地与生产使用同一套脚本，实际地址必须显式提供；缺少认证配置时拒绝启动。

生产 TURN 使用独立的 Docker 桥接容器。公网 IPv4 由部署方显式提供。配置预检和实际启动时分别从容器网卡确认唯一的私有 IPv4，用作中继绑定地址、公私地址映射的内侧地址和唯一的私网例外。禁止使用宿主机网络、外部指定例外或按网段放行。无法确认地址、存在多个候选或网卡不符合桥接部署时拒绝启动。容器重建后重新识别，不将内部地址持久化到配置或下发给浏览器。保留原有短期凭证、端口池、配额和其他内网拒绝规则。

GitHub Actions 切换发布目录前，将服务器已有的 `turn/.env` 以 `0600` 权限复制到新目录并核对内容。联合发布后端和 TURN 时，检查两个运行容器中的 STUN 地址、TURN 地址和签名密钥是否均已设置且一致。检查失败时标记发布失败，不输出配置值或摘要。未启用自托管 TURN 的环境仍按原流程发布。

包含后端的发布在候选目录合并 GitHub 配置和服务器保留项后，先核对 RustFS 管理凭据、独立应用凭据和文件公开地址。启用 TURN 时一并检查其他 Docker 容器是否占用中继端口。检查不通过时保留当前目录和运行中的服务，只报告缺失的键名或冲突类型。仅发布客户端或 MCP 时不要求配置对象存储。

RustFS 首次初始化时显式指定应用服务账号名称 `nubbi-files`，以独立的应用访问密钥标识账号。再次发布只更新已有账号的最小权限策略，不轮换凭据。初始化结束前用应用账号实际访问私有桶。

测试站沿用 Nubbi 分享入口与短期预签名传输。未单独配置文件域名时，可将 `S3_PUBLIC_ENDPOINT` 指向站点来源，由站点 Nginx 仅转发默认桶 `/nubbi-files/files/` 下的对象请求。只允许应用生成的对象路径，拒绝将上传内容作为站点脚本、样式或 Worker 加载。禁止转发站点身份凭据、记录签名查询串或开放管理接口。RustFS 继续绑定回环地址。文件域名独立部署后仍可直接切换签名来源，分享与预览接口保持不变。

GitHub Actions 通过 OpenSSH ControlMaster 复用 SSH 连接。私钥优先，密码认证使用 SSH_ASKPASS，命令行参数不携带密码。

### 小规格主机的构建与发布

- 推送到 `deploy` 触发自动发布。PR 只验证，手动 `build_only` 只构建、打包和校验。自动发布合并上次成功发布至当前提交的文件差异与区间内各提交触及的路径。即使失败后回退到相同文件内容，也重新部署受影响的服务。仅涉及仓库根目录下的 `docs/**` 且没有待恢复服务时跳过部署。
- PR 和手动 `build_only` 使用不绑定 production 的验证作业。正式发布在同一台 GitHub Runner 上固定检出提交，按范围验证、构建、打包、解包复核和部署。客户端并行检查，服务端连同 TURN 构建，MCP 和博客各自构建 Linux amd64 镜像。仅 `build_only` 上传校验后的临时发布包，不向镜像仓库发布。
- `blog/**`（含独立锁文件、`blog/README.md` 和 `blog/docs/**`）只选中博客。手动 `service=blog` 强制只选博客，`all` 手动全量。仅博客时跳过根工作区安装，在独立镜像中执行 lint、类型检查与构建，再启动无密钥、无外网的临时容器验证存活、首页拒绝访问及静态资源。
- 按范围打包网页成品、应用镜像和校验信息（博客为 `runtime-images/blog.tar`、`blog.meta`）、Compose、Nginx、存储初始化与发布脚本。在独立目录解包，校验摘要及镜像 ID，通过 Compose 创建但不启动选中容器，核对后清理。禁止重建或拉取应用镜像。只传输本轮校验通过的包，配置与私钥不入包。
- 手动 `service=blog` 在注入部署凭据前必须确认构建结果仅选中博客，客户端、服务端、MCP 和 TURN 均明确未选中。输出缺失或范围扩大时终止。只发布博客的步骤只接收 SSH 凭据、`BLOG_NUBBI_API_KEY` 和博客配置，缺少密钥时在连接主机前失败。单独传输 `blog/.env`（0600）。未发布博客时保留该文件，仅发布博客时原样保留根与服务端环境文件。
- 根 `.env` 的 `SERVER_PORT` 和 `SOCKET_PORT` 只控制宿主机映射。`server/.env` 固定监听 4000 和 4040，确保容器内网访问地址稳定。工作流未设置 `MONGO_DB_NAME` 时沿用服务端默认库名 `Nubbi`。
- 所有服务器发布入口都只消费成品，禁止拉取源码、安装项目依赖、编译或构建镜像。运行用 `docker-compose.yml` 只指定镜像，本地开发所需的构建配置单独放在 `docker-compose.override.yml`，不进入发布包。手动上线也走 GitHub Actions，不保留源码部署回退。
- 2 核 2 GB 测试主机只负责校验、配置合并、按顺序导入镜像及切换容器。切换目录前检查发布包和镜像归档 SHA-256、存储与中继条件、提交号、镜像 ID 和 Compose 服务名。缺失或不一致时中止。
- 上传前从 GitHub 检查 SSH、主机架构、Docker 与 Compose、可用内存和磁盘。手动选择 `check_host_only` 只读检查服务器，不上传或切换服务。与 `build_only` 同时选中时只构建，禁止连接服务器。日志不得包含密钥或服务器环境文件内容。
- 同一环境串行发布，按 `server [+ turn] → mcp → blog → client` 逐项切换选中服务。每项健康检查通过后才能更新下一项，博客还须通过首页与站点地图的业务检查。主机连接与健康请求设置超时，避免无限等待。保留前一份发布目录、私有桶和旧存储卷。
- 发布目录轮换时保留 Nginx 实际挂载的静态目录及配置文件。连续单独发布后端或 MCP、前置服务检查失败时，当前路径仍指向原前端，后续清理旧版本不影响线上文件。已挂载的 TURN 证书目录也随当前版本保留。

会议通过 Socket.IO 的 `/meeting` 命名空间建立连接，握手路径仍为 `/socket.io/`。断线后立即释放席位，重连时重新鉴权并发送 `meeting:join`，关闭页面时可用 `POST /meeting/leave` 兜底。会议模块在单进程内维护房间与连接代次，详见[会议事件方案](../meeting/meeting-events-design.md)。ICE 通过 `MEETING_STUN_URLS`、`MEETING_TURN_URLS`、`MEETING_TURN_SECRET` 配置，密钥只存在于服务端，TURN 地址与密钥必须成对提供。

| 文件 | 用途 |
|------|------|
| `socket/meeting/server.ts` | 创建会议专属 Socket.IO 服务并接入账号和房间生命周期 |
| `socket/authentication.ts` | Socket Session/JWT 握手认证 |
| `socket/meeting/` | 会议室 WebRTC 信令和房间状态 |

HTTP 与 Socket CORS 只允许 `env` 中声明的可信 Origin；无 Origin 的服务端或
同源调用可继续使用。请求日志只记录脱敏后的 pathname，不记录 query string，
并遮蔽 Better-Auth 密码重置路径中的 Token。服务端 500 响应不回传内部异常消息。
生产环境仅保留 Better-Auth 警告和错误日志，认证日志中的 Token、Cookie、
验证码、密码和密钥字段统一脱敏，主消息和附加参数使用同一套脱敏规则。
`TRUST_PROXY_HOPS` 默认是 `0`；仅当服务端位于确定数量的受控反向代理后方时，
才按实际代理层数设置为 `1`–`5`，认证发码限流据此读取可信客户端 IP。
全局错误处理只接受 400–599 的数字状态码，并兼容 Better Auth 的
`statusCode`；无效状态不会直接传入 Express。会议 Socket 的 ack 和事件
payload 都执行运行时校验，遗留的跨 socket 私密转发事件已移除。

---

## 客户端基础设施

### 浏览器运行契约（2026-11-06）

- `client` 使用 `createRoot` 在浏览器挂载，当前没有 SSR / hydration 入口。浏览器专用的环境地址解析与 `useIsMobile` 直接读取 `window`，不维护服务端空地址或固定桌面状态兜底。
- 编辑器引用由主站构建变量 `VITE_BLOG_SITE_URL` 指定公开博客根地址。Actions 复用博客的 `BLOG_SITE_URL` 和现有缺省值，仅注入公开网址。本地不配置时关闭文章建议。跨域只读博客已有的匿名搜索响应，禁止把公开笔记密钥放入客户端。
- Vite 地址配置沿用已声明的可选字符串类型：去掉首尾空白与尾部斜杠，API / Socket 未配置时使用当前 origin，Auth 未配置时使用 API 地址；不增加未知类型兼容层。
- 本轮仅清理已确认冗余的内部兼容分支；外部响应、持久化数据、权限隔离、请求互斥与网络错误处理继续保留。

### 外观偏好

- [外观方案](../ui/rebuild-plan.md#221-桌面外观偏好2026-12-16)在当前浏览器同源下保存配色与模式，跨刷新及同源标签页同步。偏好不含账户信息，不请求服务端，不跨设备同步。无记录、记录无效或读取受限时采用澄明浅色，写入受限时当前页面仍能切换。
- 页面初始化时应用已存外观。仅「跟随系统」随系统明暗实时变化。统一更新文档根节点的 `data-preset`、`data-scheme` 和浏览器 `theme-color`（当前画布色），使原生控件、Portal 与路由页面配色一致，切换不重载业务树。
- 手机端「更多 → 外观」提供显示模式（浅色 / 深色 / 跟随系统）与内置预设（澄明 / 柔白 / 墨绿 / 暖纸，`2×2` 网格）两组单选，缩略图跟随实际明暗并展示强调色，点选即时生效并保持面板打开。手机首屏与运行期间仅使用内置预设。缩窄窗口、点击当前选项或只改模式不会改写预设或停用自定义配色，恢复桌面时按当前模式恢复相应色组。主动改选另一内置预设才按原规则停用自定义配色。
- 沿用原有偏好记录，兼容仅包含预设和模式的旧数据。自定义配色按所选模式实际对应的浅色或深色分别保存页面背景、侧栏前景、强调色。只接受完整的六位十六进制颜色组，损坏的组回退到内置预设。选择预设和「恢复默认」停用自定义配色并保留色组。
- 试色仅在当前页面预览，「应用」后再同步其他标签页。窗口缩至手机宽度时隐藏面板并暂停预览，在内存中保留同一页面最后一次有效的草稿，恢复桌面可继续调色。系统明暗切换导致正在编辑的模式改变或其他标签页更新偏好时结束旧预览，避免草稿覆盖新选择。控件与卡片明暗跟随实际页面亮度，编辑、保存始终按用户所选模式归属。

### API 层

Nubbi 的业务 JSON 接口使用 `shared/contracts/response.ts` 定义成功与失败两种响应。`client/src/api/request.ts` 只在请求边界读取 `code`、`message`、`data`。成功时返回业务数据本身，允许协议约定的 `null`。HTTP 失败、业务错误或无效响应统一抛出 `ApiRequestError`，保留 HTTP 状态、服务端消息与业务错误码。分页、查询缓存和组件只接触业务对象，正文冲突、入会拒绝和批量部分成功仍是正常业务结果。Better Auth 原生 SDK、流式读取、对象存储直传及认证流程专用的错误数据保留原有处理。

分页、笔记写入与路径、文件管理、会议创建与准入、评论、密钥目录的共用类型按业务放在 `shared/contracts/`，通过 `import type` 引用。请求在 `server/app/routes/` 用 Zod 校验并补齐默认值，服务端内部使用校验后的类型。浏览器只依赖传输字段，保留页面自己的草稿和选择状态。数据库文档、查询条件和 React 组件属性均留在所属端。接口路径、权限与 JSON 格式不变。

| 文件 | 用途 |
|------|------|
| `api/request.ts` | 封装 JSON、原始请求体和查询参数，复用 authorizedFetch 处理会话 |
| `api/note.ts` | 笔记 API + TypeScript 类型 |
| `api/meeting.ts` | 会议 API + TypeScript 类型 |
| `api/file.ts` | 文件管理 API |
| `api/apiKey.ts` | 密钥摘要与创建、删除结果，统一 SDK 和受信业务接口的调用方式 |
| `api/collectPages.ts` | 分页聚合与账号切换检查，按需要使用记录 ID 去重 |

### 状态管理

| 文件 | 用途 |
|------|------|
| `store/atom/common.ts` | `sidebarOpenedAtom` — 侧边栏展开/收起 |
| `store/atom/appearance.ts` | `appearanceAtom` — 两端共享的明暗模式和内置预设，桌面专用自定义色组 |
| `store/atom/note/noteAtom.ts` | 笔记集合查询、目录展开与单节点派生状态 |
| `store/atom/meetingAtom.ts` | 近期与全部会议的查询以及创建操作 |
| `store/atom/uploadTaskAtom.ts` | 文件上传状态 |

使用 **Jotai** + **TanStack Query** 实现全局状态和服务端缓存。

### 自定义 Hooks

| 文件 | 用途 |
|------|------|
| `lib/auth/auth-client.ts` | 原生 `authClient.useSession()` 提供认证状态；身份变化由 `auth-navigation.ts` 整页重建 |

### 共享 UI 组件

| 组件 | 路径 | 用途 |
|------|------|------|
| Header | `components/layout/Header.tsx` | 页面顶部栏（侧边栏按钮 + 面包屑插槽） |
| 手机应用壳与列表 | `components/layout/mobile/` | 一级导航、更多面板、二级页头，以及列表操作、搜索、选择、批量栏与加载反馈 |
| WorkspaceSidebar | `components/layout/WorkspaceSidebar/` | 左侧导航（头像、菜单、笔记树、可拖拽宽度） |
| NoteMenu | `components/layout/WorkspaceSidebar/components/NoteMenu/` | 侧栏笔记树与根目录投放区 |
| Dialog | `components/ui/dialog.tsx` | 弹窗（`Modal`，桌面 Dialog / 移动 Sheet） |
| Popover | `components/ui/popover.tsx` | 非模态浮层 |
| Image | `components/ui/image.tsx` | 图片（含 fallback），沿用既有行为 |
| Separator | `components/ui/separator.tsx` | 统一分隔线；无调用的旧 Divider 已清理 |

### 路由系统

| 文件 | 说明 |
|------|------|
| `Route.tsx` | 路由装配与页面、受保护布局的按需加载 |
| `components/routing/AuthGuards.tsx` | ProtectedRoute、PublicOnlyRoute，保留既有会话状态与安全回跳契约 |
| `components/routing/RouteContent.tsx` | 路由级 Suspense 与可随导航恢复的错误边界 |
| `components/layout/UserLayout.tsx` | 稳定的页面内容树，按屏幕尺寸切换应用壳 |
| `lib/routing/mobile-routes.ts` | 与 React Router 一致的移动端主导航匹配 |
| `utils/routes.ts` | 路由路径常量 |

路由路径统一（2026-11-10）：`Route.tsx` 的业务路径与导航共用 `routes`，不再同时维护字符串声明。根路径使用 `routes.root`；笔记与会议动态路径分别使用 `routes.note(":Id")`、`routes.meeting(":roomId")`，保留既有参数名称；文件子路径使用 `${routes.file}/*`。`*` 仅作为路由兜底匹配语法保留在装配文件，不作为可导航地址加入路径表。无路径布局的子路由使用绝对路径，现有 URL、权限与匹配范围不变。

认证公开入口：`/login`、`/register`、`/reset-password` 作为 AuthLayout 的三个子路由，直接挂载 `views/login/pages/` 下的 LoginPage、RegisterPage、ResetPasswordPage；`views/login/index.tsx` 只组合 PublicOnlyRoute、AuthShell 和 Outlet。不使用 kind 分发或 location.key 强制重建，不保留 `/forgot-password` 路由或兼容跳转。URL、历史导航与回跳规则以认证 PRD「独立认证入口（2026-11-04）」为准。

认证页加载简化（2026-11-05）：RoutePending 统一只显示顶部细进度，保留辅助技术可读名称，不提供居中转圈或等待说明；RouteContent 按 React Router 路径匹配为错误边界传入 authPage，认证页异常使用暖白恢复卡、“重新加载”主动作及“返回登录”次动作，不修改其他业务页面的默认兜底。业务与流程细节见认证 PRD「客户端页面」。

RoutePending 样式使用 `min-h-dvh` 与已有语义类 `bg-brand`，避免为相同值重复使用任意值写法；最小高度仍为 100dvh，进度条颜色仍来自 --brand，动效与可访问说明保持不变。

#### 2026-10-19 路由审查修复

2026-11-22 恢复界面：业务页异常显示与内容底色融合的轻量图标、标题「暂时无法显示此页面」及短说明，取消厚重卡片和双列满宽按钮；「重新加载」为主动作、「返回首页」为次动作。导航异常使用紧凑底部恢复区域。保留真实异常捕获和控制台诊断，不自动刷新或隐藏错误；认证页既有恢复界面不变。

首页开发热更新：移除上传 Hook 时曾因保留旧 Hook 状态触发 `Should have a queue`，整页刷新后恢复，接口正常。首页组件使用 Fast Refresh 重置指令，只在开发热更新时重建首页，避免跨 Hook 结构复用状态；不扩展到笔记编辑器，不改变生产导航的状态保留规则。

- 跨越 768px 时只切换 Sidebar、Bottom Navigation 与布局属性，不替换页面内容容器、错误边界或 Outlet，保留页面 controller 与其局部状态；移动端仍不渲染 Desktop Sidebar。
- 页面错误边界同时覆盖桌面、手机和布局外页面。导航标识变化时只清除旧错误，不用路由 key 重挂载正常页面；错误界面提供重新加载、返回首页，技术详情仅记录控制台。
- 移动端主路由和选中态统一通过 React Router 的匹配规则派生，支持 `/home/`、`/note-lib/`、`/HOME` 等已经能匹配页面的地址；文件路径仍覆盖既有 `/file/*`，二级页面规则与选择模式沿用原契约。
- 页面与受保护布局按需加载，用户身份未确认时不挂载或加载受保护布局。嵌套页面加载仅替换内容区，保留已经显示的导航；分片加载失败由相同错误边界提供恢复入口。
- Sidebar 新建笔记弹窗中的编辑器也按需加载，避免编辑器从共享导航被提前引入。加载提示只描述真实等待，不改变新建笔记、草稿、保存或关闭语义。
- 保留 `/reset-password` 的公开入口、会议自身访问校验、通配回首页及原有 source 校验；本轮不新增依赖、测试或实际认证操作。

### 响应式应用壳

#### 2026-09-29 桌面侧栏交互修正

- 每次加载应用默认固定展开，不读取旧的 `sidebar-opened` 持久化值；同次应用内切换路由保留当前开关状态。只有用户主动收起后，才启用边缘悬停预览。
- 固定展开时顶部按钮为「收起侧边栏」；收起后边缘悬停 200ms 才临时展开，离开 250ms 后收回，进入浮层取消收回。临时展开时顶部按钮为「固定侧边栏」，点击恢复固定展开。
- 临时侧栏内有键盘焦点或账户菜单开启时保持可见；隐藏内容使用 inert，避免 Tab 进入不可见按钮。
- 鼠标只经过边缘后直接移回正文，也必须触发延迟收回；鼠标点击产生的焦点不锁住浮层，仅键盘可见焦点保持展开。
- 调整宽度期间不使用宽度过渡；拖拽结束、窗口失焦或组件卸载时恢复原有光标和文字选择样式。
- 本次仅优化桌面容器，不改变笔记拖拽、删除确认或移动端独立导航。

- `768px` 以下启用移动端壳：一级底部导航固定为「首页 / 笔记 / 文件 / 更多」，二级页面默认隐藏。
- 按 [Phase M0](../ui/rebuild-plan.md#111-分阶段落地口径) 管理浮层、触控尺寸与安全区。`UserLayout` 根据断点、路由和 `mobileBottomNavHiddenAtom` 同时决定底栏挂载与内容留白。`useMobileListMode` 仅协调列表模式和底栏可见性，搜索词、勾选范围、写入与确认仍由页面控制器管理。
- 手机底栏使用实色表面、顶部分隔线和统一的中性选中胶囊。每项触控高度至少 56px，图标 20–22px，文件入口保留文件语义色的上传计数。底栏可见时，主滚动区按顶栏与底栏的实际高度预留焦点滚动空间，包含上下安全区。「更多」使用共享 Bottom Sheet，承载会议、回收站、外观和账户操作。手机不渲染 Desktop Sidebar。
- 桌面侧栏保留宽度拖拽，初始展开，开关仅在当前应用会话内保留；收起后鼠标移入左侧边缘时，以带页面边距、圆角和阴影的固定宽度浮层临时出现，仅使用透明度和轻微位移动效，不触发宽度渐变或挤压正文。离开浮层后延迟收回且不改变固定展开状态。移动抽屉使用独立的临时 UI 状态，默认关闭。
- 页面高度使用动态视口并为系统安全区、顶部栏和底部导航预留空间；触摸设备不依赖 hover 暴露关键操作。

---

## 开发约定

### Dawn 独立博客（2026-12-19）

`blog/` 使用 Vue 3 + Vite SSR，自有 pnpm 工作区，先运行 `pnpm --dir blog install`。
阅读端与 Client、Server 分开构建，产品和公开 API 边界见[博客 PRD](../blog/PRD.md)。
`pnpm dev:blog` 仅启动博客（3002）；`pnpm dev:blog:full` 启动博客与主服务；
`pnpm dev:all` 再加入 Client。原 `pnpm dev` 行为保持不变。
`build:blog`、`start:blog`、`lint:blog`、`typecheck:blog` 是博客的构建、运行和检查入口。
独立端可读取本地 Markdown，或使用绑定目录的只读密钥访问通用公开笔记接口。密钥只在服务端使用，所有站点功能由独立端维护。

测试站为 Dawn 预留 `https://blog.dawnpoi.site`。独立站点配置 `sites/blog.caddy` 沿用[网关的 HTTP-01 验证与 307 跳转规则](../deployment.md#测试站-https)，将 HTTPS 请求转发至 `127.0.0.1:3002`。仅当网关代理出错并产生 502 时，返回 HTTP 503 中英文筹备页。博客启动后直接转发应用响应，无需重载网关。

在 `sites/blog.caddy` 中，仅对未携带 `Range` 请求头的 `GET` 和 `HEAD` 请求启用 `encode zstd gzip`，按客户端能力协商压缩。范围请求跳过压缩，保留应用返回的状态码和缓存策略。

### 添加新的 API 调用
1. 在 `client/src/api/` 新建文件，参考 `request.ts` 的封装
2. 定义请求/响应的 TypeScript 类型
3. 在页面组件中通过 TanStack Query 或直接调用

### 添加共享组件
1. 新的无业务基础控件统一放在 `client/src/components/ui/`。
2. 交互底座使用 `@base-ui/react`，采用 shadcn 风格的项目自有源码封装，适配 Tailwind 4.3。
3. 页面专属组件放在 `views/<page>/components/`；跨入口共享业务组件放在 `components/<domain>/`，自身私有 Hook 与工具就近放置。
4. 旧 `component/UI/` 已清理；直接引用 `components/ui`，不新增兼容转导出目录。
5. 不得重新引入 Ant Design 或任何第三方组件库；复杂表单、树和表格保留业务控制器，用共享控件重组。

### 全系统圆角规范（2026-09-20）

- `client/src/theme.css` 是圆角数值的唯一来源；Tailwind 与原生 CSS 共用这些 Token。
- `rounded-compact` / `--radius-compact`：6px，紧凑工具按钮、菜单项、树节点和轻量标签。
- `rounded-control` / `--radius-control`：8px，常规按钮、输入框、小容器和卡片内提示。
- `rounded-panel` / `--radius-panel`：10px，卡片、对话框、菜单浮层和内容面板；登录卡片也遵守此档位。
- `rounded-t-sheet` / `--radius-sheet`：14px，仅用于贴底移动面板的顶部；桌面同组件恢复 panel 档位。
- `rounded-full` 用于头像、状态圆点、胶囊和进度条；直角拼接继续使用 `rounded-none`。16px 复选框保留独立的 `--radius-checkbox`（4px），避免小方框过度圆化；品牌资产和编辑器用户内容的图形不做机械替换。
- 同一角色跨页面、跨断点保持同档位；嵌套提示和控件使用 control/compact，不能跟随外层卡片无限增大。
- 覆盖共享新旧控件、认证、首页、笔记/回收站、文件、会议和账户浮层；只调整外观，不改变高度、热区、接口和交互流程。
- 旧 `rounded` / `sm` 对应 compact，`md` 对应 control，`lg` / `xl` / `2xl` / `3xl` 对应 panel，仅保留兼容映射；业务源码使用语义名称，避免继续引入任意圆角值。

### UI 基础控件迁移第一阶段

- 以 `refactor/ui-theme-v1` 的 NoteLibrary 为样板，不改变 SideBar、Header、标题、工具栏、表格的布局及业务控制器。
- Button、Input、Checkbox、DropdownMenu 的项目封装统一消费 `theme.css`；不重新执行 shadcn init 覆盖现有主题。
- 为保护未迁移页面，Button/Input 的旧默认尺寸与 Button 的 `asChild` 兼容入口暂时保留；NoteLibrary 显式选择 36/32/28px 原有控件尺寸。
- Checkbox 使用 `checked: boolean`、`indeterminate: boolean` 和 `onCheckedChange`。每个控件必须有可访问名称；选中的行在鼠标移出后仍显示勾选状态。
- 菜单通过 `render` 组合现有按钮，不嵌套 button；复用 Base UI 的键盘导航、Escape、焦点管理和定位，Portal 点击不得冒泡触发行选择或打开。
- 输入框保留搜索清空、原位编辑和 Enter/Escape 语义，输入法组合期间不得提前提交。
- 菜单和基础控件支持 reduced-motion；通知、确认、选择与浮层已全部收敛到 `components/ui` 出口，不再存在 AntD 残留。
- 依赖版本和根锁文件必须由 pnpm 一起生成，完成全量 lint/build 和浏览器交互验收后才能标记迁移完成。

### 添加服务端中间件
1. 放在 `server/app/middleware/`
2. 导出 Express 中间件函数
3. 在 `server/app/index.ts` 的 `app.use()` 中注册

---

## 技术栈完整清单

| 层级 | 技术 | 版本约束 |
|------|------|---------|
| 运行时 | Node.js | - |
| 后端框架 | Express | 5.x |
| 数据库 | MongoDB + Mongoose | 8.x |
| 认证 | Better-Auth | 1.x |
| 验证 | Zod | 4.x（业务统一走 `zod/v3` API） |
| 实时通信 | Socket.io | 4.x |
| WebRTC | simple-peer | - |
| 前端框架 | React | 19.x |
| 构建 | Vite | 5.x |
| 状态管理 | Jotai + TanStack Query | - |
| UI 库 | Base UI + 项目自有 `components/ui` 源码层 | 见 client/package.json；不引入第三方组件库 |
| 样式 | Tailwind CSS | 4.3.x |
| 编辑器 | Tiptap (ProseMirror) | - |
| 路由 | react-router-dom | 6.x |
| 邮件 | Nodemailer | - |

---

## MCP 服务

- `mcp/` 是第三个 pnpm workspace，使用 TypeScript 和官方 MCP SDK。
- stdio 用于本地 Host；无状态 Streamable HTTP 用于云端 Host。
- MCP 不直连 MongoDB，只通过主服务 `/mcp-api/*` 调用业务逻辑。
- Docker Compose 中 MCP 服务监听 3100，主服务地址通过 `NUBBI_API_URL` 注入；宿主端口默认仅绑定 `127.0.0.1`，改绑其他网卡必须显式配置 `MCP_BIND_ADDRESS`。
- HTTP 对外必须经 HTTPS 反向代理，并配置允许的 Host 与 Origin。


### Tailwind v4 升级边界（2026-09-16）

- 客户端固定 `tailwindcss` 与 `@tailwindcss/vite` 为 4.3.3，通过 Vite 插件处理 CSS，不升级 Vite 或其他 workspace。
- `index.css` 使用 `@import`、显式 `@config` 和限定到客户端的源码扫描；`tailwind.config.js` 暂时保留原语义 Token、圆角和动画映射，避免一次改写所有页面。
- 移除客户端旧 PostCSS 配置、Autoprefixer 和第三方 scrollbar 插件；滚动条工具类由 Tailwind 4.3 提供，现有原生 CSS 滚动条外观仍保留。
- 共享控件置于 `components` 层，utility 位于最后；编辑器独立 CSS 用 `@reference` 获得原有 `@apply` 上下文。
- `tailwind-compat.css` 临时保留旧细阴影、模糊、透明轮廓和裸圆角；不要继续扩充历史兼容类，新控件使用明确语义样式。
- 浏览器最低目标变为 Safari 16.4、Chrome 111、Firefox 128；旧浏览器不在本次 v4 验收范围。
- 不改 NoteLibrary 表格列宽、侧栏、业务事件、接口或数据模型。尚需实际浏览器确认与预览部署；构建成功不能代替视觉验收。

### 统一 UI 源码层（2026-09-21）

- 基础控件唯一交互依赖为 `@base-ui/react`，源码统一放在 `client/src/components/ui/`；Label 使用原生 `label`，Separator 使用 Base UI，Button 的 `asChild` 通过 Base UI `useRender` 组合子元素，保留链接导航、事件和 ref 透传。
- 不保留 Radix、Tippy 或旧 Markdown 编辑器作为平行控件依赖；清理其无调用方的包与样式。笔记继续使用 Tiptap、自有 Markdown 文本输入和现有浮层实现，不改变保存与编辑契约。
- 客户端依赖只保留真实调用、构建工具或必需的 peer dependency；移除未接入的 `@xyflow/react`、`@tiptap/cli`、`@tiptap/extension-file-handler` 和 `@tanstack/query-sync-storage-persister`。`@tanstack/query-core` 与 `@better-auth/utils` 分别由 Jotai Query 集成和 Better-Auth 插件要求，不能仅因源码未直接导入而删除。
- `Modal` 提供可选 `fixedHeader`，启用时固定标题与关闭入口，仅正文滚动；默认布局保持原有行为。移动端通过 `SheetContent.header` 插槽将标题置于滚动正文之外。共享 Sheet 正文的底部留白和焦点滚动空间均包含底部安全区与软键盘占用的高度。
- 主客户端全量迁移到 `components/ui`，不再依赖 AntD 控件、静态消息、图标或 CSS-in-JS Provider。
- 采用 shadcn/ui 的 Base UI 源码模式，手动接入 `client/components.json`（base-nova），保留现有主题与别名；没有运行 init 覆盖主题，也不将项目定制接口宣称为官方原样组件。
- Button、Input、Checkbox、Select、Tabs、Popover、Dialog、Sheet、Tooltip、Toast 共用语义 Token、焦点与键盘规则；旧基础路径除 Divider、Image 外均为纯转导出，不保留重复实现（待收拢项见 [rebuild-plan 第 10 节](../ui/rebuild-plan.md)）。
- `Modal` 桌面展示 Dialog，默认遮罩读取主题的 `--modal-backdrop`，调用方可通过 `overlayClassName` 覆盖。移动端沿用共享 Sheet 及其独立遮罩。危险操作使用 AlertDialog。异步提交时阻止重复确认，失败保留内容，账号切换可以通过确认句柄销毁待执行操作。
- `toast` 为唯一操作结果出口，最大显示 3 条，同标识通知原位更新；短暂失败不重复插入表单错误块。长期不可用状态通常留在页面提供重试；登录页会话确认失败按认证 PRD 使用全局 info 消息提供重新确认，不在卡片内追加状态块，不改认证判断。
- 业务表单采用受控输入；日期采用本地日期时间输入后转换现有时间戳契约。目录树、表格与会议日历保留业务归属，不为迁移仿制通用 AntD API。
- 迁移范围、任务和验收记录见 [AntD 迁移计划](../ui/antd-removal-plan.md)。
