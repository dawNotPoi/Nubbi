# 认证模块 PRD

## 模块概述

用户认证系统，支持邮箱密码登录、第三方 OAuth、验证码机制、密码重置、账号注销。

### 产品身份与资源隔离边界（2026-09-21 已确认）

- 系统支持多个账号，所有账号均为同一种普通用户身份；不设置系统管理员、角色分级或权限配置后台。
- 每个用户独立使用自己的资源，服务端必须检查资源归属，不能以“不需要角色权限”为由移除跨账号隔离。
- 会议主持人与参与者是会议内职责，API Key/MCP scope 是凭证访问限制，均继续保留；现有公开发布与签名分享沿用独立访问策略。
- 本轮将统一登录状态、会话恢复、续期、退出和资源隔离实现，不改变已有账号数据与 UI 品牌风格。
- Better Auth 1.7.5 的代码适配与隔离阶段 0 验收已完成，旧密码、Session、JWT/JWKS、普通 Key/MCP Key 及验证码桥接均有虚构数据证据。真实数据库迁移、真实 SMTP/OAuth 与生产部署仍未获验收或授权，不能把隔离通过视为生产升级完成。
- 详细目标见 [认证、会话与资源隔离重构设计](./auth-session-isolation-design.md) 和 [流程图](./auth-session-isolation.excalidraw)。用户已批准执行，阶段 0 升级实施中；下文现有 Hook/API 描述不代表会话协调层已迁移。

**服务端**: `server/app/routes/auth/` + `server/app/controller/auth/` + `server/app/services/auth/` + `server/app/lib/auth.ts`
**客户端**: `client/src/views/login/` + `client/src/lib/auth/` + `client/src/hooks/useAuth.ts`

---

## 认证方式

| 方式 | 状态 | 实现 |
|------|------|------|
| 邮箱 + 密码 | ✅ 已实现 | Better-Auth email/password |
| 邮箱 + 验证码 | ✅ 已实现 | Nodemailer 发送 6 位验证码 |
| GitHub OAuth | ✅ 已实现 | Better-Auth GitHub provider |
| Google OAuth | ✅ 已实现 | Better-Auth Google provider |
| 长期 API Token | ✅ 已实现 | Better-Auth apiKey plugin |

### API Token 用途预设

- **通用 API**：兼容现有外部程序集成；历史无 permissions 的 Token 继续保留完整业务访问能力。
- **MCP Agent**：固定授予 Note 的 read/create/update/move/archive/trash/restore，不授予 publish、purge、file、meeting。
- 两类 Token 共用 `nb_` 前缀、哈希存储、过期、限流、列表和撤销机制；明文仅在创建时返回一次。
- MCP Agent Token 由 `POST /auth/api-key/mcp` 创建，该接口只接受真实 Session/JWT，不接受 API Token。
- Better Auth 的外部 API Key create/update 请求禁止携带服务端专用 `userId`，防止绕过 Session 代其他用户创建或修改 Token。
- 账号注销会先撤销该用户全部 API Key；API Key 鉴权同时验证所属用户仍存在，避免已注销账号产生孤儿数据。
- JWT 鉴权同样确认用户仍存在；MCP Token 创建端点仅接受受信浏览器 Origin 或无 Origin 的服务端调用。
- MCP 身份同时由不可变的权限指纹兜底识别，即使历史 Token 的 metadata 曾被降级，也不能转而调用旧写路由。
- MCP Agent Token 只能通过 `/mcp-api` 访问 Note；普通 `/note` 路由会拒绝该身份，避免绕过 Agent 子树与字段策略。
- 自定义 JSON 端点统一由类型化路由注册器解析 Zod Schema；Route 不直接访问 Model 或编排账号清理。
- 账号注销由 Auth Service 统一清理 Note、Summary、Tag、Image、Meeting、评论、文件、上传任务和认证集合。
- 注销开始后拒绝该账号的新写请求，并等待当前进程内已进入的 HTTP/Socket 写操作完成后再清理，避免并发写回已删除数据。
- Better Auth 的认证写入口与 Session/Account 数据库 Hook 使用同一注销 tombstone；注销开始时主动断开该用户现有 Socket。
- 密码重置成功后撤销该用户既有 Session；短期 JWT 最长继续存活 15 分钟。

---

## API 端点

### 注册
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/auth/register/send-code` | 发送注册验证码到邮箱 |
| POST | `/auth/register/email` | 邮箱注册（需验证码） |

### 邮箱验证
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/auth/email/verify-by-code` | 验证邮箱 |
| POST | `/auth/email/resend-verification-code` | 重发验证码 |

### 密码
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/auth/password/reset/send-code` | 发送密码重置验证码 |
| POST | `/auth/password/reset-by-code` | 用验证码重置密码 |

### 账号
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/auth/account/delete/send-code` | 发送注销验证码 |
| POST | `/auth/account/delete/confirm` | 确认注销 |

所有 6 位验证码每次签发最多允许 5 次失败尝试；失败计数必须使用数据库
原子递增，达到上限后立即作废，避免并发请求覆盖计数。
公开发码入口还共享进程级来源地址与服务总量限流，防止轮换邮箱消耗 SMTP；
邮箱维度的 60 秒冷却仍由验证码业务层执行。

### Better-Auth 内置
| 方法 | 路径 | 说明 |
|------|------|------|
| ALL | `/api/auth/*` | Better-Auth 自动处理（登录、session、OAuth 回调等） |
| POST | `/auth/api-key/mcp` | 创建固定权限的 MCP Agent Token |

---

## 核心库文件

| 文件 | 职责 |
|------|------|
| `server/app/lib/auth.ts` | Better-Auth 配置（providers、session、database） |
| `server/app/lib/email.ts` | 邮件发送服务 |
| `server/app/lib/emailVerification.ts` | 邮箱验证码生成/校验 |
| `server/app/lib/passwordReset.ts` | 密码重置码生成/校验 |
| `server/app/lib/registerVerification.ts` | 注册验证码 |
| `server/app/lib/accountDeletionVerification.ts` | 注销验证码 |
| `server/app/lib/env.ts` | 环境变量（含邮件、OAuth 密钥等） |
| `server/app/controller/auth/` | 注册、邮箱、密码、账号、头像和 API Key 用例 |
| `server/app/services/auth/account-deletion.ts` | 跨领域账号数据清理 |

阶段 0 的迁移命令、隔离证据、回退边界与真实环境授权清单见
[`better-auth-upgrade-runbook.md`](./better-auth-upgrade-runbook.md)。阶段 A–D 的本地实现与隔离验证结果见 [`auth-refactor-verification.md`](./auth-refactor-verification.md)；真实数据库尚未迁移。

### 客户端统一会话协调层（阶段 A / Task 1）

- `client/src/lib/auth/session-coordinator.ts` 是浏览器进程内唯一可写会话来源；UI 只读取 `status/user/generation/operation/error/initialized`，token 不进入 UI 快照。
- Session/access token 与 JWT 仅保存在协调器私有内存。每次 Provider 调用捕获发起代次，`set-auth-token` / `set-auth-jwt` 只有在响应代次仍匹配时才能提交；JWT 只是请求凭证，不构成第二份登录状态。
- `bootstrap`、刷新与 JWT 续期在同一代次共享一个在途请求，认证读取使用 10 秒超时；新鲜 JWT 不额外读取会话，过期 JWT 通过同一恢复入口刷新。
- 邮箱登录同步取得操作锁，成功后仍通过协调器做一次受控会话确认；OAuth 发起只发布 `redirecting`。只有用户与可用 Session/access token 同时存在时才发布 `authenticated`。
- 身份变化先提升 generation 并使旧响应失效。退出开始即清空本地身份、发布 `anonymous` 并回到登录页；远端确认前禁止新的登录，失败通过通知与重试入口处理，不恢复旧身份。退出意图保存在当前标签页，刷新后继续退出。
- 邮箱登录、OAuth、退出和账号注销共用 Cookie mutation 串行门槛；请求超时会先中止底层 fetch、等待其落定并受控确认 Cookie 会话，确认完成前不允许下一次身份 mutation。OAuth 仅接受 `http:` / `https:` 跳转地址，且只在原 generation 仍有效时导航一次。
- 业务请求收到响应时先核对捕获的 userId/generation；旧账号的晚到 401 抛出 stale-generation 错误，不刷新或失效当前账号。账号注销在途不提供受保护凭证，明确 4xx 与 transport-indeterminate 分别处理。
- 路由、登录、`useAuth` 与业务请求已正式接入协调器；`client/src/utils/auth.ts` 只保留实际调用的统一导出和派生 `useSession`，不持有第二份身份。零调用兼容包装与无作用 token setter 已删除。
- 私有查询按账号生成 key；身份切换先取消旧请求，再清空缓存、上传显示状态并断开 Socket/Peer/media。上传持久记录绑定 owner，跨标签只广播无敏感数据的身份变化通知。
- 普通后台会话刷新暂时失败时，仍新鲜且未被服务端拒绝的 JWT 保留身份；首次恢复与已拒绝凭证无法确认时暂停受保护内容，转到保留 `returnTo` 的正常登录页，通过全局 info 消息提示并提供重新确认入口；退出确认失败仍停留登录页并提供重试。
- 服务启动只检查认证索引与 API Key 迁移状态；缺失时停止并提示维护命令，不自动迁移真实数据库。

Better Auth 的账号关联配置只声明在 `account.accountLinking`；认证日志同时按
字段名和字符串内容清理 Cookie、Bearer、JWT、API Key、验证码和密码。

开发环境允许 `localhost`、`127.0.0.1` 和 `::1` 使用实际启动端口访问认证
接口，兼容 Vite 在默认端口被占用后切换端口；生产环境仍只信任
`CLIENT_URL` 和 `BETTER_AUTH_URL` 配置的精确 Origin。

---

## 客户端页面

### 登录页 `/login`
- 登录表单优化（2026-10-19）：保留现有欢迎便签、品牌资产与左右分栏；按邮箱登录、注册、邮箱验证、密码找回拆分表单及 Hook，页面只编排步骤和安全回跳，登录状态仍由唯一认证协调器维护。
- 未验证邮箱登录进入验证步骤后，显式调用既有重发接口；仅依据接口接受结果或服务端剩余冷却显示状态，不假设 Better Auth 登录自动发码。公开接口接受请求不代表邮件已送达，提示使用“已请求发送，请查收邮箱”。
- 验证码冷却按标准化邮箱和用途（注册 / 验证 / 密码重置）记录截止时间，切换步骤不清空；按当前时间计算剩余秒数，后台恢复时立即校正。冷却期间保留服务器返回的剩余时间，服务端限流始终是最终约束。
- 注册动作区分注册失败、结果不确定、已注册但登录未完成、已登录。已注册时进入保留邮箱的登录表单；结果不确定时保留输入并提示先尝试登录，不自动重发注册请求，也不宣称账号创建失败。
- 公开认证 JSON 请求设置 15 秒超时并中止 fetch；超时、断网或成功响应无法解析均视为结果不确定，不自动重试副作用请求。错误统一中文化，表单内字段错误通过 aria-describedby 与输入关联。
- 表单请求使用同步在途锁；离开步骤后忽略晚到的 UI 更新与跳转。注册、验证和重置提交期间锁定字段及步骤切换，发码时锁定邮箱；公共验证码输入统一处理六位数字与自动填充。
- 密码找回与独立重置页共享校验、提交 Hook 和字段组件；独立页保留邮件查询参数预填和完成态，登录页内找回成功后返回登录并保留邮箱。
- OAuth 回调使用 completed / cancelled / failed 的明确结果，access_denied 与 OAUTH_CANCELLED 均归为取消；关闭弹窗、拒绝授权和整页回跳取消均静默恢复。错误参数清理保留 returnTo，真实会话仍经协调器确认。
- Auth 输入框统一显式使用 48px，主提交按钮 48px、普通操作至少 44px；不再通过后代 input/button 选择器覆盖共享控件尺寸，密码切换尺寸由共享 PasswordInput 自身持有。
- GitHub 桌面登录使用独立窗口；移动端或弹窗被拦截时沿用整页跳转，Google 保持不变。轻量 `/oauth-callback.html` 只通知流程结果，不传用户或 token；使用随机标记隔离的同源 BroadcastChannel，不依赖跨站跳转后 opener 的存续，原页面校验 origin 与标记，再通过唯一协调器确认会话。取消恢复按钮，失败与超时使用 toast；保留服务端 state/PKCE 和账号关联校验。
- `client/src/views/login/index.tsx` — 组合内部布局与认证步骤组件，页面流程由内部 `hooks/use-login-page.ts` 管理；标题、字段、表单与 OAuth 按钮统一归属内部 `components/`。
- OAuth 取消授权按静默返回处理：协调器只返回 `OAUTH_CANCELLED`，不发布可见错误，登录页按该错误码抑制 toast；取消不改变当前登录状态，失败与超时仍提示。禁止把取消改成「未完成」类错误提示，也不要保留两套文案。
- 登录卡片提供同级的 Google / GitHub 图标加文字按钮，复用现有 `useAuth` 和 Better Auth OAuth 流程，不新增认证 SDK。第三方品牌标识由登录组件内的固定 SVG 呈现，不依赖 Lucide 的品牌图标导出。
- 发起第三方登录时显示对应渠道的等待状态，阻止重复点击和同时提交邮箱登录；失败后用单次浮动提示（toast）说明并恢复重试，不在卡片内追加错误块。
- 成功回跳沿用校验后的 `returnTo`；用户取消或 OAuth 回调失败沿用现有错误回跳处理，不改变账号关联策略。
- 客户端不保存 OAuth 密钥。服务端配置 `AUTH_GOOGLE_ID`、`AUTH_GOOGLE_SECRET`、`BETTER_AUTH_URL` 和 `CLIENT_URL` 后重启。
- 本地授权回调为 `http://localhost:4000/api/auth/callback/google`；线上登记实际认证服务的 HTTPS 地址加 `/api/auth/callback/google`，必须与 Google 控制台完全一致。
- 配置和真实 Google 授权登录需单独验收；按钮接入不代表 OAuth 控制台配置已完成。
- 认证卡片采用已确认的「欢迎便签」方向：暖白纸面、左对齐欢迎文案与固定便签精灵，精简无功能的折角和短线装饰；桌面保留左侧品牌场景并降低标语重量，移动端在卡片标题区显示 NUBBI 字标。
- 登录页 Google / GitHub 并排呈现，邮箱为主表单，忘记密码入口与密码标签同排；登录、注册、验证及重置共用标题与卡片样式，沿用认证流程。
- 短屏通过卡片滚动保留说明和操作；主要按钮至少 44px，输入框 48px，减少动态效果偏好下关闭过渡。
- OAuth 错误提示位于欢迎区下方、登录入口之前，短屏回跳后无需滚动到卡片底部即可理解失败原因并重试；密码找回保留 44px 热区，不以加高标签行换取点击范围。
- 小字号说明和占位文字使用 `theme.css` 的 `--auth-text-secondary`，仅在 AuthShell 内映射次级文字色；其在暖白纸面与白色输入框上的对比度均超过 4.5:1，不修改其他业务页的 Token 映射。
- 会话首次确认只显示与应用底色一致的细进度提示，不使用品牌插画或独立加载卡片。确认失败不展示独立状态页，也不把未确认会话当成已登出：复用全局 toast 的 info 消息提示连接问题，登录卡片内不追加状态块，也不保留独立的 AuthSessionNotice 组件。消息使用稳定标识避免堆叠，持续显示到用户关闭或会话恢复，保留“重新确认”操作，确认期间禁用该操作；保留登录入口和原始页面地址，确认成功后回到原页面，离开登录页时清理消息。

### 登录页目录与职责（2026-10-19）

```text
views/login/
├─ index.tsx                          登录页面入口，组合布局和认证步骤
├─ reset-password.tsx                 独立重置入口，路由仍为 /reset-password
├─ components/                        页面内部布局、品牌展示、标题和字段
│  ├─ auth-shell.tsx                  登录与独立重置页共用布局
│  ├─ auth-brand-panel.tsx             桌面品牌内容
│  ├─ auth-card-header.tsx             认证步骤标题与固定品牌资产
│  ├─ social-login-buttons.tsx         第三方登录按钮
│  ├─ login-form.tsx                  邮箱与第三方登录表单
│  ├─ register-form.tsx               注册表单
│  ├─ email-verification-form.tsx     邮箱验证表单
│  └─ …                              内部字段、验证码与重置表单
├─ hooks/use-login-page.ts            步骤切换、安全回跳、会话消息、回调错误清理与焦点
├─ hooks/use-*-form.ts                各表单自身字段、校验和请求生命周期
├─ model/                            页面表单校验与错误文案
└─ styles/auth-shell.css              认证区域样式
lib/auth/                            全站会话协调器、动作和协议
hooks/useAuth.ts                     全站认证状态与动作门面
```

- 登录与独立重置入口都在 `views/login` 内组合私有 AuthShell；路由只引用页面入口。标题、字段、校验、表单 Hook 和样式不因认证步骤之间复用而上提。
- 全站会话、凭据和请求鉴权归属 `lib/auth`，React 会话订阅归属 `hooks`；API Token 弹窗及其私有组件、Hook、类型统一在 `components/api-token` 内部。
- 目录整理沿用当前类名、样式、品牌资产和 Desktop / Mobile 布局；不新增基础组件体系或依赖。
- 页面 Hook 仅承接已有页面流程：保留 returnTo 校验、OAuth 错误参数清理、会话不可确认 info 消息、退出失败 toast、步骤切换聚焦和中文输入组合期间不提交。会话及认证请求仍复用唯一协调器。
- 邮箱、提示和临时验证密码的跨步骤保留 / 释放规则保持不变；各表单 Hook 的发码、冷却、互斥请求和卸载处理沿用现有实现。

### 登录表单封装整理（2026-11-03）

- 保留页面入口、页面流程 Hook、各表单 Hook、页面私有组件与全站认证协调器的职责边界；不新增依赖、通用表单引擎、请求队列或跨实例请求合并。
- 字段变化及对应错误清理由表单 Hook 的业务动作统一处理；登录与邮箱验证组件不再直接调用状态 setter，注册与重置沿用字段 change 动作及变更邮箱清空验证码的规则。
- 表单 Hook 统一派生界面所需的忙碌、提交中、字段禁用及操作禁用状态；组件只消费状态、绑定动作和呈现文案。保留登录退出失败时的重试入口、注册结果不确定时锁定字段但允许返回登录，以及邮箱已验证后的重复验证保护；发码时不误显示注册、验证或重置提交中。
- useAuthTask 只负责当前 Hook 实例内的同步防重入与组件挂载检查：忙碌时忽略新调用，不排队、不取消网络请求，也不承诺校验邮箱或请求版本；回调明确命名为 isMounted。
- 验证码冷却按用途和标准化邮箱共享于当前页面运行环境，跨表单重新挂载继续沿用；请求锁仍属于各 Hook 实例。刷新、跨标签及服务端实际限流不由该内存记录保证，继续以服务端响应为准；对外能力不扩大为共享进行中请求。
- 整理所改表单与 Hook 的类型、条件分支和 JSX 排版，沿用现有文案、校验、焦点、可访问标识、品牌、样式和桌面/移动端布局；不改认证成功、失败、恢复与回跳语义。

### 密码重置 `/reset-password`
- `client/src/views/login/reset-password.tsx` — 邮件验证码重置密码

### 登录表单优化验收与已知遗留（2026-10-19）

- 已完成改动范围 ESLint 与前端构建；现有 tsconfig 的 ES2020 类型库导致三个非认证文件的 Array.at 报错，临时使用 ES2022 类型库检查通过，未更改无关项目配置。
- 浏览器已检查登录、注册和找回密码空表单字段错误及 aria-describedby；390px 手机、768px 平板、1440px 桌面布局和 390×460 短屏滚动；access_denied 整页回跳会清理错误参数、保留 returnTo，且不显示错误通知。
- 已知遗留：本轮隔离接口辅助服务的启动被自动审批策略拦截，未实测真实发码、注册后自动登录失败、请求超时及完整 OAuth 弹窗往返。上述分支已静态审查，仍需可用隔离环境进行端到端验收；真实 SMTP、OAuth 和移动端软件键盘不计为本轮通过项。

---

## 客户端核心 Hook

### `useAuth`
- 路径：`client/src/hooks/useAuth.ts`
- 提供：`isAuthenticated`, `hasAccessToken`, `initialized`, `sessionPending`, `user`
- 用途：ProtectedRoute 和 PublicOnlyRoute 依赖此 hook 判断登录状态

---

## 路由守卫

| 组件 | 路径 | 行为 |
|------|------|------|
| `ProtectedRoute` | `client/src/components/routing/auth-guards.tsx` | 未登录或会话不可确认 → 保留 `returnTo` 并重定向到 `/login`；确认期间只显示细进度提示，不挂载或加载受保护布局 |
| `PublicOnlyRoute` | `client/src/components/routing/auth-guards.tsx` | 已登录 → 重定向到 `returnTo` 或 `/home`；会话不可确认时显示正常登录表单 |

2026-10-19 路由审查修复仅提取守卫与加载提示的位置；保留首次会话确认、正在登录 / 回跳期间保留表单、会话不可确认时的恢复能力，以及 query / state 中 returnTo 的既有优先级。重新确认入口现由全局 info 消息提供。登录、重置与会议入口共用路由内容的加载和错误恢复能力，不合并它们不同的鉴权规则。

---

## 认证组件

| 组件 | 路径 | 用途 |
|------|------|------|
| 认证布局 | `client/src/views/login/components/auth-shell.tsx` | 登录与独立重置页共用背景、品牌和卡片布局 |
| 认证标题 | `client/src/views/login/components/auth-card-header.tsx` | 各步骤标题与固定品牌资产 |
| 登录 / 注册 / 邮箱验证表单 | `client/src/views/login/components/` | 各步骤呈现，与对应表单 Hook 配套 |
| 验证码输入 | `client/src/views/login/components/verification-code-input.tsx` | 六位数字输入与发码按钮 |
| 密码重置表单 | `client/src/views/login/components/password-reset-form.tsx` | 登录页找回与独立重置页共用字段和 Hook |
| AccountDeletionModal | `client/src/components/account/AccountDeletionModal.tsx` | 账号注销确认弹窗 |

---

## 中间件

| 文件 | 导出 | 用途 |
|------|------|------|
| `server/app/middleware/authentication.ts` | credential helpers | 解析并验证 Session、JWT、API Key 与所属用户 |
| `server/app/middleware/account-mutation.ts` | `trackAuthenticatedMutation` | 跟踪认证写请求并与账号注销互斥 |
| `server/app/middleware/session.ts` | `requireAuth`、scope guards | 执行路由权限决策并注入类型化 auth context |

所有 `/note`、`/file`、`/meeting` 等业务路由均使用 `requireAuth` 中间件。

---

## 如何开发新功能

### 添加新的 OAuth Provider
1. 在 `server/app/lib/auth.ts` 添加 provider 配置
2. 在 `.env` 添加对应的 CLIENT_ID 和 CLIENT_SECRET
3. 在 `server/app/lib/env.ts` 的 zod schema 添加新字段
4. 在登录页添加 OAuth 按钮（参考现有 GitHub/Google 按钮）

### 添加新的验证场景
1. 参考 `server/app/lib/emailVerification.ts` 创建新的验证工具
2. 在 `server/app/routes/auth/` 添加 Schema 和类型化路由声明，并在 `server/app/controller/auth/` 实现用例
3. 确保验证码有 TTL 和重发限制

---

## 依赖关系

- 被所有业务模块依赖（认证是入口）
- 依赖 `lib/email.ts`（发送邮件）
- 依赖环境变量 `env.ts`

### 密钥管理弹窗视觉优化

- 列表加载失败显示常驻错误与重试入口，不当作空列表；刷新失败保留上次列表并提示数据可能未更新，失败时隐藏数量。重试期间禁用重试按钮。
- 桌面弹窗与手机 Sheet 固定标题和关闭入口，长内容在正文区域滚动；创建和删除期间仍沿用禁止关闭规则。
- 标题统一为「密钥管理」，使用暖白卡片与青绿主动作；桌面弹窗宽 760px，手机复用共享 Sheet。
- 创建区用两张原生单选卡片解释 MCP Agent 与通用 API 权限，名称和有效期提供常驻标签，保留名称长度、默认有效期及创建中禁用规则。
- 已有密钥改为卡片列表，完整保留用途、权限、掩码、最后使用和过期时间；删除继续走现有危险确认。
- 明文密钥仍仅创建时显示一次，复制与关闭清理逻辑不变。本轮仅改呈现，不生成真实密钥进行验收。
