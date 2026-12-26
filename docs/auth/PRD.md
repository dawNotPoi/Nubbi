# 认证模块 PRD

## 2026-12-20 认证页方案 A · ToC 网页端单栏居中极光画布

登录、注册、邮箱验证和重置密码共用以下布局与文案规则，取代旧版认证页视觉方案。沿用现有路由、Better Auth、授权回调、发码冷却、错误恢复和安全 `source` 回跳。

- 桌面和手机均为全屏单栏。画布使用 `--auth-surface`，浅色为白底，深色随主题切换。顶部居中铺一层由蓝、天青过渡到翡翠绿的柔光，品牌色固定，不随工作区预设变化。柔光向四周自然淡出，浅色不透明度 7%，深色 12%。不加边框、投影、插画或示例内容。
- 表单最大宽度 384px，桌面整体居中略偏上。顶部居中单独放置 48px「04 · 澄光极光章」纯图标徽章（不重复横排 `NUBBI` 字标，带柔和极光投影），与标题间距 18px。手机（小于 768px）保留安全区，输入字号 16px。短屏收紧外侧留白，页面可自然滚动。
- 标题居中，桌面 25px / 600、手机 23px / 600；表单标签与文本链接 14px，输入框与主按钮 15px，兼顾大屏阅读舒适度。登录和注册分别只显示「登录 NUBBI」「创建 NUBBI 账号」，将品牌名融入标题，不加副标题、欢迎语或宣传标语。「重置密码」下只保留一句「输入注册邮箱，验证后设置新密码。」验证步骤的标题为「验证邮箱」，下方显示收件邮箱和实际发码状态。
- 登录先展示邮箱、密码和主按钮「登录」，「重置密码」与密码标签同排。Tab 依次到达邮箱、密码、登录、重置密码，密码显隐仍可用键盘操作。下方为「或」分隔线、并排的 Google / GitHub 和「还没有账号？创建账号」。
- 输入框和主按钮高 44px，文本操作热区至少 44px。标签与输入框相距 6px。登录表单中，邮箱框到密码标签、密码框到登录按钮均为 20px。错误提示利用字段间距，长文案自行换行并撑开布局。步骤和错误提示淡入，减少动效时关闭。
- 主按钮只显示动作文字，浅色用深墨底白字，深色用浅底（`#F4F5F7`）深墨字（`#18191B`）。常态、悬停和按压均使用认证页配色，不跟随工作区强调色。保留键盘焦点环、按压、加载和禁用反馈。Google 与 GitHub 按钮用浅灰底和细边框，随深色模式切换。「重置密码」「创建账号」「返回登录」等文本操作默认无下划线，悬停与键盘聚焦时下划线自左向右平滑展开（减少动效偏好时关闭过渡），保留键盘焦点环。
- 输入框静息态带轻微纸面底影，聚焦态采用利落深墨边框（`#111827`，深色模式反转为 `#DCE0E8`）、3px 淡中性外圈和清冷灰选区；同时覆写 `:-webkit-autofill` 背景，消除浏览器自动填充造成的浅蓝或淡黄底块。错误时保留红边和淡红外圈。占位与错误文字对比度均至少 4.5∶1。所有样式限定在认证页，复用现有主题变量。
- 注册和重置的邮箱与验证码之间只留正常字段间距，发码校验失败聚焦邮箱。验证码粘贴先滤除非数字再取前六位。新密码下方常显「密码至少 8 位」，错误占用同一行。登录密码仍只校验非空。
- 浏览器默认标题为「NUBBI」，提供简体中文描述、社交分享元信息及同源品牌图标和独立窗口清单。爬虫可访问登录等公开入口，工作区私有路径禁止抓取，访问控制仍由认证与服务端权限检查负责。

## 原生客户端迁移（2026-11-12）

当前客户端实现以 [原生会话与整页重建](./native-client-plan.md) 为准：页面直接使用 Better Auth `useSession()`，JWT 由官方插件提供；登录身份变化整页导航。删除自建协调器、认证 Hook 和业务清理注册表。正常续期与资料更新不重建应用。

客户端 auth 目录只保留 client、actions、navigation、authorized-fetch 四个职责文件。删除自定义 AccountScope，异步任务直接引用原生 Session，业务模块自行定义账号缓存 key。浏览器 OAuth 授权窗口是 actions 的私有流程；站内登录 Dialog 继续放在组件目录。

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
**客户端**: `client/src/views/login/` + `client/src/lib/auth/`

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
- **公开笔记只读**（`published-notes`）由受信任来源与真实 Session/JWT 保护的 `POST /auth/api-key/published-notes` 签发。入参为 name、可选 expiresIn 和必填 rootNoteId，验证根归属本人、未删除、无密码。服务端将根写入不可由外部变更的 metadata，固定权限 `publishedNotes:read`。只允许调用 `/open/notes` 下的只读接口，禁止管理笔记、文件、会议及其他资源。此入口拒绝无绑定的旧密钥、通用密钥、MCP、登录态或匿名身份。旧受限密钥不能降级成通用密钥，须重新签发。
- 三类 Token 共用原有哈希存储、过期、限流、列表和撤销机制，明文仅在创建时返回一次。桌面与手机选择「公开笔记只读」时必须选定目录，支持查找和辨认路径，说明授权仅含后代中显式公开的笔记，应用可能对外展示。目录记录保留根标识，允许用户复制。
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
| POST | `/auth/api-key/published-notes` | 为本人指定的目录创建公开笔记只读密钥 |
| POST | `/auth/api-key/directory` | Session/JWT 与受信任 Origin 限定；按当前账号读取全部密钥的展示摘要，供目录筛选、排序和计数 |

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

### 客户端会话与业务凭据（2026-11-12）

- Better Auth 原生会话是唯一身份来源，页面使用 `authClient.useSession()`；不另存用户或 Session 副本。
- 登录、退出、切换账号、确认会话失效后整页导航，新文档重新建立内存状态；首次恢复、正常续期和资料更新不刷新页面。
- JWT 由官方插件签发，客户端按需内存复用、合并并发获取；业务请求最多进行一次满足前置拒绝与可重放条件的认证重试。
- 原生会话标识和导航中止信号隔离旧请求；上传持久记录继续绑定账号，资源归属由服务端验证。
- Cookie 写操作失败在操作处反馈，网络故障不伪造退出。注销确认、验证码、OAuth 取消和安全 source 回跳保持原有业务约束。
- 不再使用清理注册表、恢复队列、自建认证状态机；页面卸载和组件 cleanup 释放资源。
- 服务启动只检查认证索引与 API Key 迁移状态；缺失时停止并提示维护命令，不自动迁移真实数据库。


Better Auth 的账号关联配置只声明在 `account.accountLinking`；认证日志同时按
字段名和字符串内容清理 Cookie、Bearer、JWT、API Key、验证码和密码。

开发环境允许 `localhost`、`127.0.0.1` 和 `::1` 使用实际启动端口访问认证
接口，兼容 Vite 在默认端口被占用后切换端口；生产环境仍只信任
`CLIENT_URL` 和 `BETTER_AUTH_URL` 配置的精确 Origin。

---

## 客户端页面

- 认证表单的提交事件统一使用 React 的 `SubmitEvent<HTMLFormElement>`，不使用已弃用的 `FormEvent`；仅收紧事件类型，保持现有校验、聚焦和异步提交行为。

### 登录页 `/login`
- 邮箱密码登录主线（2026-11-10）：表单只负责输入、校验、提交和错误；认证动作调用原生 SDK，成功后整页安全跳转；`PublicOnlyRoute` 只处理已登录访问认证页。直接访问默认进入首页；受保护页带来的安全 `source` 保留路径、查询与锚点；站外、认证页或无效目标回退首页。已登录访问认证入口遵循同一规则，不重复导航或显示登录成功 Toast。
- 登录只检查邮箱非空、基本格式与密码非空，不套用新密码长度要求。提交期间禁用字段与入口；`LoginForm` 直接调用认证方法，用一个当前提交渠道状态驱动 loading，并在 finally 中恢复，不再使用 `useAuthTask`、独立同步锁或挂载检查回调；成功后由认证动作整页导航，原生客户端负责会话。接口失败在密码下方、提交按钮上方显示，与密码错误共用反馈区。长文本自然换行，不裁切。错误凭证统一为“邮箱或密码不正确，请重试”，不标红两个字段；编辑任一凭证即清除旧提交错误，网络失败恢复操作且不自动重试。OAuth 保留原有交互和 Toast。
- 正常注册校验验证码后创建已验证账号，登录不再切换邮箱验证表单或向其他组件传递密码。若服务端拒绝历史未验证账号，表单提示通过已有“创建账号”入口完成邮箱验证；该入口发码时仍可识别已有未验证账号，不重复注册。历史数据是否存在尚未核实，不修改数据库或放宽服务端验证要求。
- 代码阅读顺序：`LoginPage` 组合表单和导航 → `LoginForm` 的私有 `useLoginForm` 校验、提交、显示失败 → lib 的 `signInWithEmail` 调用原生 SDK → 成功后安全整页回跳。页面直接使用原生 `useSession()`。登录动作统一使用 `signInWithEmail`、`signInWithGitHub`、`signInWithGoogle`，页面直接导入认证函数，不保留 login 方法别名；表单按渠道显式分支并直接调用对应方法，不创建临时方法别名，不将未知渠道默认交给 GitHub，未知渠道沿用第三方登录失败提示且不发起认证请求；动作回调使用 `onSignIn`。页面、组件和 `/login` 路由名称保持现有约定。
- 登录页文案与桌面、手机布局以本篇开头的认证页方案为准。
- `views/login/model/authText.ts` 集中维护各步骤标题、必要的功能说明、浏览器标题和登录表单文案。`AuthCard` 通过 `text` 接收文案，仅在有说明时渲染说明段落。校验和接口错误仍由原有业务模块负责。
- 邮箱登录、注册、邮箱验证和密码找回分别管理表单及 Hook。页面只编排步骤和安全回跳，登录状态由 Better Auth 原生会话维护。
- 注册入口遇到已有未验证邮箱而进入验证步骤后，显式调用既有重发接口；仅依据接口接受结果或服务端剩余冷却显示状态，不假设 Better Auth 登录自动发码。公开接口接受请求不代表邮件已送达，提示使用“已请求发送，请查收邮箱”。
- 验证码冷却按标准化邮箱和用途（注册 / 验证 / 密码重置）记录截止时间，切换步骤不清空；按当前时间计算剩余秒数，后台恢复时立即校正。冷却期间保留服务器返回的剩余时间，服务端限流始终是最终约束。
- 注册动作区分注册失败、结果不确定、已注册但登录未完成、已登录。已注册时返回登录并显示账号已创建的提示，邮箱重新填写；结果不确定时保留输入并提示先尝试登录，不自动重发注册请求，也不宣称账号创建失败。
- 公开认证 JSON 请求设置 15 秒超时并中止 fetch；超时、断网或成功响应无法解析均视为结果不确定，不自动重试副作用请求。错误统一中文化，表单内字段错误通过 aria-describedby 与输入关联。
- 注册、验证、重置与发码请求继续使用同步在途锁；离开步骤后忽略晚到的 UI 更新与跳转。上述表单提交期间锁定字段及步骤切换，发码时锁定邮箱；公共验证码输入统一处理六位数字与自动填充。登录表单按上文的直接调用方式实现。
- 密码重置统一在 `/reset-password` 完成，复用密码重置表单与 Hook；邮件仅提供六位验证码，用户回到同页输入验证码和新密码，明确成功后返回登录并提示密码已更新，邮箱重新填写。
- OAuth 回调使用 completed / cancelled / failed 的明确结果，access_denied 与 OAUTH_CANCELLED 均归为取消；关闭弹窗、拒绝授权和整页回跳取消均静默恢复。错误参数清理保留 source，真实会话由 Better Auth 原生 refetch 确认。
- 认证控件显式使用共享组件的尺寸接口，密码显隐按钮由共享 `PasswordInput` 提供。
- GitHub 桌面登录使用独立窗口；移动端或弹窗被拦截时沿用整页跳转，Google 保持不变。轻量 `/oauth-callback.html` 只通知流程结果，不传用户或 token；使用随机标记隔离的同源 BroadcastChannel，不依赖跨站跳转后 opener 的存续，原页面校验 origin 与标记，再通过原生 refetch 确认会话并整页回跳。取消恢复按钮，失败与超时使用 toast；保留服务端 state/PKCE 和账号关联校验。
- `client/src/views/login/index.tsx` — 提供共享 AuthLayout（PublicOnlyRoute → AuthShell → Outlet）；Route.tsx 直接选择 pages/ 下的 LoginPage、RegisterPage、ResetPasswordPage，不再传 kind 或设置强制重建 key。
- OAuth 取消授权按静默返回处理：认证动作返回 `OAUTH_CANCELLED`，不发布可见错误，登录页按该错误码抑制 toast；取消不改变当前登录状态，失败与超时仍提示。禁止把取消改成「未完成」类错误提示，也不要保留两套文案。
- 登录表单提供同级的 Google / GitHub 图标加文字按钮，直接调用 lib 中的 Better Auth OAuth 流程，不新增认证 SDK。第三方品牌标识直接引用 `react-icons` 的 `FcGoogle`（彩色）与 `FiGithub`（线性），不手绘 SVG、不复制路径，也不依赖 Lucide 的品牌图标导出；尺寸继续由共享 Button 管理，图标对辅助技术隐藏。
- 发起第三方登录时显示对应渠道的等待状态，阻止重复点击和同时提交邮箱登录；失败后用单次浮动提示（toast）说明并恢复重试，不在表单内追加错误块。
- 成功回跳沿用校验后的 `source`；用户取消或 OAuth 回调失败沿用现有错误回跳处理，不改变账号关联策略。
- 客户端不保存 OAuth 密钥。服务端配置 `AUTH_GOOGLE_ID`、`AUTH_GOOGLE_SECRET`、`BETTER_AUTH_URL` 和 `CLIENT_URL` 后重启。
- 本地授权回调为 `http://localhost:4000/api/auth/callback/google`；线上登记实际认证服务的 HTTPS 地址加 `/api/auth/callback/google`，必须与 Google 控制台完全一致。
- 配置和真实 Google 授权登录需单独验收；按钮接入不代表 OAuth 控制台配置已完成。
- `AuthShell` 统一展示品牌与画布。`AuthCard` 只呈现当前步骤的标题、可选说明和表单。
- 认证页至少铺满 `100dvh`，按内容决定高度。键盘弹出或已展开时切换输入框，将当前字段滚入视野，给反馈和下一步操作留出空间。字体放大、长错误和短屏场景只滚动整页，不裁切字段、错误或焦点环，不按高度改变步骤。
- 登录、注册和重置密码均为单步表单，移除字段分步、上一步和下一步。登录保留邮箱与密码；注册和重置保留邮箱、六位验证码、密码，移除用户名及确认密码输入。密码保留显示 / 隐藏；至少 8 位仅用于注册和重置的新密码，登录只要求非空。提交时一次校验全部字段并聚焦首个错误。
- 注册和重置将邮箱、验证码合为同一个邮箱验证区域：邮箱占一行，验证码输入与发送按钮同排，验证码始终可见。每个输入有独立可访问名称与错误关联；修改邮箱清空验证码及其旧错误，冷却仍按标准化邮箱和用途隔离。发送按钮明确显示“60 秒后重发”，区域预留一行状态，持续展示“已请求发送，请查收邮箱”；不把接口接受请求表述为邮件已送达。
- 发码期间仅锁定邮箱、发送按钮与最终提交，允许继续填写验证码 / 密码以及返回登录；提交期间仍锁定整张表单，保持原有同步请求锁和卸载后忽略响应的机制。邮箱验证步骤同样允许发码期间输入验证码和返回登录。
- 手机及触控环境进入或切换表单不自动聚焦输入框；桌面精细指针环境保留自动聚焦。提交校验失败仍定位首个错误，并允许浏览器将该输入滚动到可见位置。
- 所有认证入口保持原表单和标题，不展示退出中间界面、退出失败提示区或“重试退出”入口；页面移除 recovery 状态、整卡 inert 及对应样式。实际认证请求期间仍由表单忙碌状态防止重复提交，退出失败状态不算进行中。退出明确成功后整页跳转；失败保留当前页面并由操作入口提示，不另存退出恢复状态。GitHub 授权窗口仍在用户点击时同步打开。
- 重置成功由重置页面提示一次成功 Toast，再返回登录，不在登录页重复展示结果。
- 注册接口 `/auth/register/email` 只接收 email、password、code；由服务端使用已标准化邮箱的 @ 前缀作为初始显示名称，允许前缀中的点号、加号及短名称，不再使用原用户名 3–20 位字符限制。名称不作为唯一身份，账号隔离和登录继续依赖用户 ID 与邮箱，不修改已有账号名称；本轮不新增个人资料编辑入口。
- 保留请求互斥、注册结果不确定时的登录恢复入口、验证码校验和成功回跳。短屏仍展示品牌、收件邮箱与全部操作。
- OAuth 异步失败与回调错误使用全局 Toast 单次提示，授权取消静默恢复；密码重置入口保留 44px 热区，不以加高标签行换取点击范围。
- 次级说明和占位文字分别使用 `--auth-text-secondary` 与 `--auth-input-placeholder`，仅在认证区域内应用。
- 会话首次确认与路由加载只使用顶部细进度，不增加居中转圈、等待说明或跳转中间页；登录提交期间保留当前表单，成功后直接跳转。加载提示保留辅助技术可读名称。认证页加载失败沿用路由错误边界，以“重新加载”为主操作、“返回登录”为次操作，保留刷新恢复能力。
- 会话无法确认时保留表单与原始页面地址，不展示连接中断提示或“重试连接”入口；移除页面 connection 状态及无调用方的 retrySession 门面。认证成功后仍回到目标页面，不创建带“重新确认”动作的持续 Toast，也不自动轮询会话。
- 低频状态与普通表单使用同一标题、文字、图标和控件尺度：结果提示采用无背景的 18px 线性图标配中性文字，不嵌套灰色提示卡；验证邮箱的发送按钮与验证码同行，发送状态常驻，返回登录置于共同底部位置。注册结果不确定时隐藏不可继续提交的表单，显示明确说明、当前邮箱与“前往登录”，不重发注册，也不跨页面预填邮箱。
- 字段错误仍在字段下方；邮箱密码登录失败使用表单内提示，其余异步操作失败沿用 Toast。按钮等待文案和取消授权后的静默恢复保持不变。低频状态切换聚焦可读标题，触控环境不主动唤起键盘；长邮箱、错误文案和短屏保持可读及操作可达。

### 独立认证入口（2026-11-04）

- 登录、注册、重置密码分别使用 `/login`、`/register`、`/reset-password`，不以 `kind` 查询参数决定表单。三个公开入口共用 `AuthShell`、`AuthCard`、现有表单与原生会话；已有会话沿用 PublicOnlyRoute 的安全回跳规则。
- 认证布局由 `views/login/index.tsx` 导出的 AuthLayout 统一组合 PublicOnlyRoute、AuthShell 和 Outlet；三个独立页面作为其子路由，首次会话确认显示顶部细进度。
- AuthLayout 和三个公开 Page 使用具名函数的默认导出，路由直接通过 `lazy(() => import(...))` 按需加载，不再增加具名导出到 default 的转换；内部共享组件继续使用具名导出。
- URL 决定当前公开页面，入口之间的用户切换写入浏览器历史；刷新、直接访问、前进和后退恢复对应页面。切换不同页面时自然卸载旧表单，释放密码、验证码及验证步骤；同一页面仅清理 OAuth 查询参数等导航不强制重建，保留当前输入。各页面和验证步骤同步更新浏览器标题。
- 登录回跳仅通过 URL 查询参数 `source` 传递，表示登录前的来源页面（如 `/login?source=%2Fnote-lib`）；不保留旧 returnTo 参数别名，普通守卫与会议入口均不再写入或读取 state.from。`source` 只接受安全站内业务地址，排除上述三个认证入口，包含大小写、URL 编码与尾斜杠变体，避免认证后循环。入口切换保留已校验的目标；未显式提供安全目标时沿用首页。
- 登录、注册、重置各自管理邮箱，不读取或写入 email 查询参数，不通过路由 state 或 AuthLayout 共享邮箱；切换入口只携带安全 source。注册内部的邮箱验证仍由 RegisterPage 持有 verificationEmail 并传给验证表单。完成结果由原操作页面提示一次 Toast，不通过路由 state 传递 authNotice，登录页面不接收或展示跨页面结果提示。
- 邮箱验证仅保留为注册入口处理已有未验证账号的临时步骤，不新增外部验证路由；切换入口、离开路由或刷新后释放验证上下文。验证成功返回登录，不保留密码或自动登录分支；已有发码和冷却保持不变。
- 注册已完成但自动登录未完成、邮箱验证后返回登录以及密码重置成功均导航到 `/login`，保留安全回跳，原页面先提示一次结果 Toast，邮箱重新填写；这些流程完成后的导航替换当前历史项，避免后退到已消费的提交步骤。普通“返回登录”仍作为用户导航保留历史。
- 移除独立 `views/login/reset-password.tsx` 页面，`/reset-password` 直接对应 `pages/ResetPasswordPage.tsx` 中的完整验证码重置流程；不注册 `/forgot-password` 或保留兼容跳转。表单始终提供手动发码，验证码不从 URL 预填，不保留旧页面的禁止发码分支或独立完成态；服务端 redirectTo 继续指向 `/reset-password`。
- 不改验证码接口、OAuth、账号关联及认证结果语义，不新增依赖、自动化测试文件或品牌资产。

2026-11-10 路由整理验证：Route.tsx 与认证目录 ESLint 零警告，ES2022 类型库检查、生产构建和 diff 空白检查通过；已静态核对共享守卫、Outlet、页面卸载、OAuth 参数清理和样式加载。现有浏览器连接与 Computer Use 审批阻塞尚未解除，本轮未完成实际浏览器的直达、前进后退及登录跳转验收。

本轮验证：变更范围 ESLint（零警告）、生产构建、客户端 ES2022 类型库检查和服务端类型检查通过；默认客户端类型检查此前已知基线为文件管理和会议评论滚动的三处 `Array.at` / ES2020 报错，本次未修改这些文件。静态审查覆盖公开入口守卫、邮箱预填与安全回跳、临时密码释放、请求互斥和卸载处理，以及单步字段、邮箱变更清空验证码与错误、密码长度校验、服务端邮箱前缀昵称、验证码冷却和可访问标签。浏览器扩展连接不可用，原生 Chrome 检查被权限系统拒绝；本次未实际验收外部直达、刷新、前进后退、真实认证、不同尺寸视觉或软件键盘交互，不将构建通过视为视觉验收。

### 登录页目录与职责（2026-11-10 更新）

```text
views/login/
├─ index.tsx                          共享 AuthLayout：认证守卫、布局与 Outlet
├─ pages/                             路由直接引用的独立页面
│  ├─ LoginPage.tsx                   登录表单、导航及私有 OAuth 回调 Hook
│  ├─ RegisterPage.tsx                注册表单及已有账号验证步骤
│  └─ ResetPasswordPage.tsx           重置表单及完成后的返回登录
├─ components/                        布局、业务表单与共用字段
│  ├─ layout/                        共用布局、标题、焦点与输入法处理
│  │  ├─ AuthShell.tsx
│  │  └─ AuthCard.tsx
│  ├─ login/                         登录表单及私有表单 Hook
│  │  └─ LoginForm.tsx
│  ├─ register/                      注册流程及私有表单 Hook
│  │  └─ RegisterForm.tsx
│  ├─ resetPassword/                 重置密码流程及私有表单 Hook
│  │  └─ PasswordResetForm.tsx
│  ├─ verification/                  注册入口已有未验证账号的邮箱验证步骤
│  │  ├─ VerificationContent.tsx
│  │  └─ EmailVerificationForm.tsx
│  └─ shared/                        认证表单之间复用的字段和状态提示
│     ├─ AuthFeedback.tsx
│     └─ AuthFields.tsx
├─ hooks/
│  ├─ useAuthTask.ts                  跨表单使用的请求防重入和卸载检查
│  └─ useVerificationCode.ts          跨表单使用的发码与冷却
├─ model/
│  ├─ authText.ts                     集中维护页面展示文案
│  ├─ authError.ts                    页面错误文案
│  └─ formValidation.ts               表单校验
└─ styles/authShell.css               认证区域样式
lib/auth/                            原生客户端、JWT、身份导航与项目动作
hooks/useAuth.ts                     已删除；页面使用原生 authClient.useSession()
```

- Route.tsx 用一个无路径父路由挂载 AuthLayout，三个子路由直接引用独立 Page；现有 Content 改名并移动到 pages/，不增加空转发页面。共享布局不读取 location，也不设置 kind 或 location.key；页面状态随对应路由组件卸载而释放。
- AuthShell 管理单栏画布、品牌与移动端键盘避让。AuthCard 管理标题、可选说明、内容容器、浏览器标题、聚焦及中文输入组合期间的提交保护。各 Page 显式组合 AuthCard 和对应表单。仅注册入口按已有账号的验证状态进入 VerificationContent，登录密码只保留在登录表单中。
- SocialLoginButtons 及其渠道类型继续作为 LoginForm.tsx 内的私有实现，品牌图标直接引用图标库，不另设 Mark 包装组件；跨表单共用字段统一从 AuthFields.tsx 导出。组件在模块顶层声明，保留既有 DOM 类名、文案、样式和表单请求行为，不新增组件注册表或通用流程引擎。
- 模块内组件文件使用 PascalCase，独立 Hook、工具与样式使用 camelCase。四个仅供单一表单使用的 Hook 与其类型留在对应组件文件中，不导出，也不保留旧路径转发文件；仍按私有 Hook 管理逻辑、组件负责渲染的方式组织。CSS 类名、URL、校验和认证业务行为不随文件整理改变。
- 全站会话、凭据和请求鉴权归属 `lib/auth`，组件通过 `authClient.useSession()` 订阅会话。API Token 弹窗及私有交互保留在 `components/account/ApiTokenModal/`。
- `shared/contracts/apiKey.ts` 描述密钥的创建参数和目录摘要。服务端兼容历史记录，筛选可展示字段并转换权限。`client/src/api/apiKey.ts` 对接目录、MCP 和公开笔记密钥创建接口与 Better Auth 的普通密钥操作。完整密钥仅在创建成功后交给弹窗展示，不进入目录或查询缓存。
- components 按 layout、login、register、resetPassword、verification、shared 分组，页面入口放 pages/，表单及其私有 Hook 放对应业务分组；shared 仅存放认证域内复用的字段和提示。直接导入实际文件，不增加目录转导出或旧路径兼容壳。目录整理沿用当前类名、样式、品牌资产和 Desktop / Mobile 布局，不新增基础组件体系或依赖。
- 删除 useLoginPage 和 useAuthNavigation，各 Page 直接使用 useLocation / useNavigate。utils/auth.ts 的 resolveAuthSource 仅接收候选路径字符串，校验安全性或回退首页；查询参数由 Page 和守卫使用 useSearchParams 读取，withSource 只拼接安全回跳地址；OAuth callbackURL 仅在 LoginForm 私有 Hook 发起第三方登录时，根据当前 URL 的 source 经安全校验后构造，不作为页面到表单的参数传递。普通返回和操作完成使用不同回调，完成时由 Page 提示一次结果 Toast 并显式传 replace: true，不根据提示内容决定历史行为。OAuth 错误提示与参数清理由 LoginPage 内的私有 Hook 处理，错误回调仍进入登录入口；取消静默、保留其他查询参数 / hash / state 的规则不变。会话使用原生客户端，身份变化后整页导航。
- 入口切换不传递邮箱、密码或结果提示，完成反馈由原页面负责；各表单 Hook 的发码、冷却、互斥请求和卸载处理沿用现有实现。

### 登录表单封装整理（2026-11-03）

- 保留页面入口、流程内容组件、各表单 Hook、页面私有组件与原生客户端及项目认证动作的职责边界；不新增依赖、通用表单引擎、请求队列或跨实例请求合并。
- 字段变化及对应错误清理由表单 Hook 的业务动作统一处理；登录与邮箱验证组件不再直接调用状态 setter，注册与重置沿用字段 change 动作及变更邮箱清空验证码的规则。
- 表单 Hook 统一派生界面所需的忙碌、提交中、字段禁用及操作禁用状态；组件只消费状态、绑定动作和呈现文案。保留注册结果不确定时切换为前往登录的恢复说明，以及邮箱已验证后的重复验证保护；发码时不误显示注册、验证或重置提交中。
- useAuthTask 只负责当前 Hook 实例内的同步防重入与组件挂载检查：忙碌时忽略新调用，不排队、不取消网络请求，也不承诺校验邮箱或请求版本；回调明确命名为 isMounted。
- 验证码冷却按用途和标准化邮箱共享于当前页面运行环境，跨表单重新挂载继续沿用；请求锁仍属于各 Hook 实例。刷新、跨标签及服务端实际限流不由该内存记录保证，继续以服务端响应为准；对外能力不扩大为共享进行中请求。
- 整理所改表单与 Hook 的类型、条件分支和 JSX 排版，沿用现有文案、校验、焦点、可访问标识、品牌、样式和桌面/移动端布局；不改认证成功、失败、恢复与回跳语义。

### 密码重置 `/reset-password`

- 唯一页面入口为 `client/src/views/login/pages/ResetPasswordPage.tsx`；密码重置表单与 Hook 继续放在该目录内部。
- 登录入口文案为「重置密码」，重置页标题为「重置密码」；输入邮箱、手动请求验证码、读取邮件、填写验证码与新密码均围绕同一页面完成，成功后返回登录。
- 邮件发送逻辑仅发送六位验证码，没有独立重置链接；服务端仍由 Better Auth 生成底层 token，并通过项目验证码接口完成校验与重置，不改会话撤销、冷却或有效期规则。

### 登录表单优化验收与已知遗留（2026-10-19）

2026-11-10 主线整理补充：登录目录、useAuth 与路由守卫 ESLint 零警告，生产构建和 ES2022 / DOM / DOM.Iterable 类型库检查通过；默认类型检查仍为下述三处既有 Array.at 报错。静态 review 检查了邮箱登录字段校验、同步互斥、卸载后的反馈抑制、唯一成功跳转、错误文案与可访问关联、已有未验证账号恢复路径；复用现有反馈留白、品牌和触控样式。浏览器连接宿主不可用，原生 Edge 访问未获 Computer Use 自动审批，未完成本轮实际页面、真实账号或移动端视觉验收。历史未验证账号数据仍待核实，本轮不操作真实数据库。

- 已完成改动范围 ESLint 与前端构建；现有 tsconfig 的 ES2020 类型库导致三个非认证文件的 Array.at 报错，临时使用 ES2022 类型库检查通过，未更改无关项目配置。
- 浏览器已检查登录、注册和找回密码空表单字段错误及 aria-describedby；390px 手机、768px 平板、1440px 桌面布局和 390×460 短屏滚动；access_denied 整页回跳会清理错误参数、保留当时的 returnTo 参数（历史验收，尚未验证本轮 source 命名），且不显示错误通知。
- 已知遗留：本轮隔离接口辅助服务的启动被自动审批策略拦截，未实测真实发码、注册后自动登录失败、请求超时及完整 OAuth 弹窗往返。上述分支已静态审查，仍需可用隔离环境进行端到端验收；真实 SMTP、OAuth 和移动端软件键盘不计为本轮通过项。

---

## 客户端核心 Hook

### 原生 `useSession`
- 入口：`client/src/lib/auth/auth-client.ts` 的 `authClient.useSession()`。
- 提供：`data`（user/session）、`isPending`、`error`、`refetch`。
- 页面与路由直接订阅；认证动作从 lib 导入，提交状态归属各表单。

---

## 路由守卫

| 组件 | 路径 | 行为 |
|------|------|------|
| `ProtectedRoute` | `client/src/components/routing/AuthGuards.tsx` | 未登录或会话不可确认 → 保留 `source` 并重定向到 `/login`；确认期间只显示细进度提示，不挂载或加载受保护布局 |
| `PublicOnlyRoute` | `client/src/components/routing/AuthGuards.tsx` | 登录、注册、重置密码入口共用；已登录 → 重定向到 `source` 或 `/home`；会话不可确认时显示对应认证表单 |

2026-10-19 路由审查修复仅提取守卫与加载提示的位置；保留首次会话确认、正在登录 / 回跳期间保留表单，以及 URL source 的安全回跳规则。会话不可确认时保留认证表单与安全回跳地址，不再提供卡片底部连接提示和会话重试入口。登录、注册与重置密码现共用公开认证守卫，会议仍保留自身访问校验；各入口共用路由内容的加载和错误恢复能力。

---

## 认证组件

| 组件 | 路径 | 用途 |
|------|------|------|
| 认证布局 | `client/src/views/login/components/layout/AuthShell.tsx` | 共用单栏画布、品牌和移动端键盘避让 |
| 认证标题与内容容器 | `client/src/views/login/components/layout/AuthCard.tsx` | 共用标题、可选说明、浏览器标题、焦点与输入法处理 |
| 登录 / 注册 / 邮箱验证表单 | `client/src/views/login/components/` | 各步骤呈现，与对应表单 Hook 配套 |
| 持久认证提示 | `client/src/views/login/components/shared/AuthFeedback.tsx` | 无底色线性图标与持续状态说明 |
| 共用认证字段 | `client/src/views/login/components/shared/AuthFields.tsx` | 字段标签与错误、六位验证码输入与发码、邮箱验证组合区域 |
| 密码重置表单 | `client/src/views/login/components/resetPassword/PasswordResetForm.tsx` | 重置密码页面的字段、发码与提交操作 |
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
- 桌面「密钥管理」采用 886 × 568px 弹窗并受视口约束。目录独立滚动、表头固定，可搜索名称或前缀，按用途及「全部 / 7 天内到期 / 已过期」筛选，按上次使用或到期时间排序。选择一行后在右侧查看权限、掩码及时间。展开和收起详情保持弹窗尺寸，删除沿用危险确认。手机继续使用现有 Sheet 和卡片列表。
- 桌面弹窗打开时，仅已有密钥才指定搜索框为初始焦点。加载期间显示「正在加载密钥…」。空目录使用 48px 中性圆角钥匙图标、标题「还没有密钥」和提示 `点击右上角「新建密钥」创建接口接入凭证`，仅右上角保留「新建密钥」按钮。已有密钥但筛选无结果时显示「没有匹配的密钥」和「清除筛选」描边按钮。
- 目录摘要从已认证账号的默认配置凭证中投影读取，排除归属冲突记录。仅返回 ID、名称、前缀、用途、权限和时间；读取超过 100 把时也须覆盖完整目录。
- 桌面「新建密钥」在目录上方单独打开宽 552px、高度随表单内容变化的弹窗。底层目录保留筛选、详情及滚动位置，取消或完成后焦点回到新建入口。字段依次为名称、用途、授权目录（仅公开笔记只读时显示）、有效期，初始聚焦名称；三种用途纵向排列，原生单选、整行可选、权限说明常显。默认 MCP Agent 和永久有效；名称限 32 个字符，从第 28 个字符起显示计数，有限期限显示预计本地到期日。
- 表面与分隔线使用暖中性色，主动作、选中项与输入焦点使用工作台 `--primary` 色阶。名称为空或缺少必选目录时禁用提交，创建请求期间锁定表单与关闭动作。失败保留草稿，成功后在同一窗口展示一次性明文和复制入口，目录密钥同时显示可复制的目录 ID，关闭即清除明文。交互验收使用隔离的临时凭证。
