# 客户端目录职责整理

## 目标与范围（2026-10-19，用户已确认）

统一 `client/src` 的归属规则，移除顶层 `component/` 和 `features/`。按真实调用范围放置文件：页面专属内容留在页面内部，组件专属内容留在组件内部，跨页面共享能力才上提。仅调整职责归属、导入路径和入口组合，不改变 API、会话、权限、确认、上传、保存及 Desktop / Mobile 交互语义，不引入依赖或测试。

## 客户端封装与命名（2026-12-16）

阅读源码时可以从[客户端阅读路线](./client-reading-guide.md)出发，按侧栏展开和正文保存两个操作追踪状态与接口。

以 `views/MeetingRoom/` 为结构样板。路由页面和复合组件使用同名大驼峰目录，`index.tsx` 负责组合并只默认导出同名组件。页面下分区可放入 `components/`，小区域里的私有叶子、Hook 和模型就近平铺。不同分区共用的能力上提到最近的共同父级，禁止引用兄弟组件包内部文件。登录模块继续保留独立页面入口约定，基础控件沿用 `components/ui/` 的名称和组合 API。

- 页面入口负责组合。独立领域规则放在纯函数中，异步写入和状态切换由对应 Hook 协调，叶子组件只接收展示与本地交互需要的数据和回调。
- 组件、组件文件和类型用大驼峰，专用 Hook 用 `useXxx.ts`，私有工具和模型用小驼峰，单包样式用 `style.css`。公开函数显式声明类型，中文文档逐项说明入参与返回值。模块级纯值常量使用大写下划线。
- `WorkspaceSidebar` 负责根级拖放和共享上下文。`SidebarFrame/` 组合侧栏布局，拖动调宽与折叠时的鼠标预览由独立的私有 Hook 管理。笔记树、根目录投放区与树节点交互在 `NoteMenu` 中维护。树组件不通过目录转发。工作区共用的页头、搜索、工具栏和容器按各自文件直接引用。
- 按状态所有权选择工具。TanStack Query 持有服务端缓存，现有查询 atom 继续复用缓存。跨组件的 UI 状态使用 Jotai，频繁变化的集合按实际消费字段派生，纯写入方用 `useSetAtom`。输入草稿、单视图选择和弹窗开关保留在所属组件或 Hook 内。
- 需要在视图卸载、账号变化或重复触发时撤销旧确认的操作共用 `hooks/useConfirmation.ts`。弹窗文案、危险操作、选中快照与错误恢复仍由各业务负责。
- 客户端按业务调用 API。与 `server/` 共用的 HTTP 类型放在 `shared/contracts/`，用 `@shared` 引用。业务请求成功时由 `api/` 返回领域数据，状态层不再拆第二次 `data` 或检查统一响应码。只调整类型和客户端内部调用方式。保留路由、权限、请求、缓存键、确认流程、样式和现有移动端行为。验收包括类型检查、ESLint、生产构建、依赖检查与桌面关键操作抽查。

上传摘要只保留由 `lib/upload/hash.ts` 启动的 `hashWorker.ts`，移除未被引用、会被原样复制到构建目录的旧 `public/worker.ts`。文件大小统一由 `lib/file/presentation.ts` 换算，上传上限保留原显示精度。

## 客户端静态检查

客户端以 ES2020 为兼容目标，数组末项读取须兼容空数组。组件使用可订阅的状态渲染界面，ref 用于事件处理、异步任务及外部资源。通过全量 ESLint、TypeScript 与生产构建验证。

## 目录边界

| 位置 | 职责 |
| --- | --- |
| `views/<page>/` | 路由页面及其私有组件、Hook、模型、工具、样式；路由只导入页面入口 |
| `components/ui/` | 唯一无业务基础控件；继续使用 Base UI 与现有 Token |
| `components/brand/` | 已确认的固定品牌资产组合 |
| `components/layout/` | 应用壳、Sidebar、导航与共享 Header，保留自身私有组件和 Hook |
| `components/<domain>/` | 多个入口使用的业务组件；组件私有 Hook、类型与工具就近放置 |
| `hooks/` | 跨页面复用的 React Hook；按需按领域分组 |
| `lib/<domain>/` | 跨页面共享的非 UI 能力，包括认证协调、上传引擎、笔记缓存及数据规则 |
| `api/`、`store/`、`utils/` | 分别保留接口请求、全局状态、无业务通用工具的既有职责 |

共享组件和 `lib` 不反向依赖页面内部实现；页面之间不通过导入对方内部组件实现共享。文件拆分本身不构成上提理由，禁止为删除一个旧目录再造同义的业务总目录。

登录模块补充（2026-11-06）：组件文件使用 PascalCase，独立 Hook、工具与样式文件使用 camelCase，保留 index.tsx 入口。index.tsx 提供 AuthLayout（PublicOnlyRoute → AuthShell → Outlet），路由直接引用 pages/ 下的独立 Page；Page 组合 AuthCard 和表单并管理自身流程；AuthCard 管理标题、焦点与输入法处理。四个表单的私有 Hook 仍留在各自组件内，OAuth 回调 Hook 留在 LoginPage；独立 hooks 目录保留 useAuthTask、useVerificationCode；页面直接导航，不跨页共享邮箱，移除 useLoginPage 与 useAuthNavigation。范围限定在 views/login，不改变其他模块命名、样式类名或认证协议。

登录组件按职责使用二级目录：layout 放 AuthShell / AuthCard；login、register、resetPassword 放对应 Form，verification 放内部验证 Content 与 Form；三个公开页面集中在 pages/；shared 放 AuthFields / AuthFeedback。同一流程就近维护，私有 Hook、第三方按钮和品牌子组件继续留在所属组件内。直接导入实际文件，不增加转导出 index 或旧路径兼容壳。

## 迁移归属

| 原内容 | 目标位置与边界 |
| --- | --- |
| 认证页面 UI、表单 Hook、校验及样式 | `views/login/{pages,components,hooks,model,styles}/`，三个页面共用 `views/login/index.tsx` 中的 AuthLayout |
| 全局认证与请求能力 | `lib/auth/` 创建原生客户端、管理 JWT 请求和身份整页导航；页面直接使用 `authClient.useSession()`，不设置认证 Hook 门面 |
| 笔记库页面与列表组件 | `views/NoteLibrary/`，编辑器页面的草稿 Hook 和目录归入 `views/NoteEditor/`，封面和正文布局归入 `components/note/NoteDocument/` |
| 笔记目标选择器 | `components/note/NoteTargetPicker/`，供笔记库与 Sidebar 新建笔记入口使用；页面自己的浮层包装保留本地 |
| 笔记树与新建笔记 Hook | Sidebar 内部；跨入口使用的笔记规则、缓存、查询 key 放 `lib/note/` |
| 文件管理组件、controller、模型 | `views/FileManager/` 内部，桌面快捷键只从页面入口接入。共享传输组件与上传按钮放 `components/upload/` |
| 笔记回收站组件与 controller | `views/NoteLibrary/components/NoteTrash/`，桌面面板与原有独立页面共享数据和操作 |
| 会议管理、月历、房间连接逻辑 | 分别归入 `views/MeetingManager/`、`views/MeetingRoom/`；创建会议与邀请组件保留在 `components/meeting/`，近期会议列表由 `views/HomePage/components/RecentMeetings/` 维护 |
| API Token 弹窗及子组件 | `components/account/ApiTokenModal/` 保留私有交互和展示规则，目录及创建入参共用 `shared/contracts/apiKey.ts`，请求在 `api/apiKey.ts` |
| 账号相关弹窗 | `components/account/`，供 Sidebar 与移动端更多入口使用 |
| 上传任务 UI 与引擎 | UI 在 `components/upload/`；共享上传 Hook 在 `hooks/upload/`；非 UI 引擎与断点会话在 `lib/upload/` |
| 共享 Tiptap 编辑器 | `components/editor/TiptapEditor/`，插件与内部 Hook 仍放在编辑器内部 |
| 旧 `component/UI/` | 引用直接指向 `components/ui`；Image 原样迁入，删除无调用的旧转导出、重复 Card 和 Divider，不保留兼容壳 |

## 执行与验收

1. 先更新方案、模块索引和受影响 PRD，再迁移源码与引用；保留工作区已有改动。
2. 路由通过 AuthLayout 共享守卫与 AuthShell，并直接挂载 LoginPage、RegisterPage、ResetPasswordPage；页面只组合卡片和对应表单，不再次选择页面类型。
3. 对迁移前后进行导入解析、相对路径、循环依赖及实现内容比对；检查 CSS、Worker、动态导入等路径。
4. 对比迁移前后的 ESLint 与 TypeScript 诊断，已有问题单独记录；构建并检查实际浏览器渲染。禁止将构建通过等同于全业务或视觉验收通过。
5. 同步活跃规范和 PRD 的目录引用；历史 changes 与已完成阶段记录保留其历史上下文。

## 首次目录迁移前的基线（2026-10-19）

- 默认类型检查存在三个既有 `Array.at` / ES2020 lib 不匹配，分别在文件 controller、文件路径与评论滚动逻辑；目录整理不修改其行为或 tsconfig。
- 完整 ESLint 存在既有 React Hooks 规则诊断，需以迁移前后诊断对比判断是否引入回归。
- 真实数据库、SMTP、OAuth 和有权限的业务操作不通过此次目录调整重新触发；浏览器证据需明确实际覆盖范围。
- 上传状态和任务类直接引用 `lib/upload/`，不保留 `utils/file.ts` 的转发入口。共享的查询客户端和环境配置仍沿用现有入口。

## 首次目录迁移记录（2026-10-19）

- 已迁移 192 个文件，清理 9 个旧 UI 转导出 / 无调用重复实现；额外将 React 会话订阅独立到共享 Hook，页面入口自行组合内部认证布局。
- TypeScript 导入解析未发现失效路径；不存在共享组件 / Hook / lib 反向引用页面实现，也没有跨页面引用私有文件。迁移前后的实现内容比对仅出现认证布局组合与会话 Hook 提取这两类预期变化，未新增循环依赖；原有三个循环关系保留。
- 生产构建通过。使用 ES2022 类型库检查通过；默认类型检查仍为上述三个既有错误。完整源码 ESLint 与迁移前同为 82 个错误、5 个警告，没有新增诊断。
- 本地生产预览已检查桌面登录、登录 / 注册 / 找回密码空表单校验与步骤切换、390px 手机布局、独立重置页邮箱 / 验证码预填；未出现浏览器运行时异常。未执行真实登录、邮件发送、密码重置提交或 OAuth 授权，未将此结果扩展为有权限业务页面的完整验收。

## 后续路由审查修复（2026-10-19，用户已确认）

`Route.tsx` 只装配路由；共享认证守卫、加载提示与可恢复错误边界归入 `components/routing/`，稳定的响应式应用壳归入 `components/layout/UserLayout.tsx`，移动导航匹配归入 `lib/routing/`。具体行为和验收以基础设施 PRD「2026-10-19 路由审查修复」为准。该修复包含页面与布局按需加载、错误恢复、断点切换保留页面实例以及主导航匹配一致性，不扩展 lib / utils 清理范围。

### 路由修复验收

- 变更范围 ESLint、ES2022 类型库检查、生产构建通过；完整源码 ESLint 仍为既有 82 个错误、5 个警告，无新增诊断。
- 当前构建入口单个 JS 从 2,464,832 字节降为约 328 KB，预加载和按需分片另计。匿名访问 `/file/?q=check#anchor` 正确回跳登录，保留完整 returnTo；浏览器未请求受保护布局或编辑器分片。已进入笔记库但未打开编辑器时也不请求编辑器分片。
- 使用浏览器内隔离响应验证：桌面→390px 手机→桌面的笔记库搜索词保持不变，手机不渲染桌面 Sidebar；`/HOME/`、`/note-lib/`、`/FILE/` 均显示正确的主导航及选中态。
- 隔离中止笔记库分片请求后，错误界面可见且主导航保留；点击首页后错误界面清除，正常首页恢复。桌面认证页与手机笔记库已有真实浏览器截图检查，正常路径无运行时异常。
- 隔离检查未发送真实认证或业务写请求，未修改数据库、SMTP 或 OAuth 配置；未创建自动化测试文件，未提交此轮改动。
