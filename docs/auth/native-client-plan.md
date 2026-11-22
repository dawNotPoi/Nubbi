# Better Auth 原生会话与整页重建

## 已确认方案（2026-11-12）

用户确认：页面直接使用 `authClient.useSession()`；标准认证使用 Better Auth 原生方法与官方 JWT 插件。登录、退出、账号切换、确认登录失效后整页导航，重新初始化应用；正常 Session 续期、JWT 更新和头像修改不重建页面。首次恢复已有会话只初始化一次，不触发刷新循环。

## 实现职责

- `auth-client.ts` 创建唯一 Better Auth React 客户端，启用 API Key 与 JWT 插件。
- 删除 `useAuth`、`useAuthSessionSnapshot`、自建 `useSession`、`session-coordinator` 和迁移草稿中的派生认证状态机。
- `auth-actions.ts` 直接调用 SDK。保留验证码注册、密码重置、账号注销、GitHub 桌面弹窗与移动端整页授权。邮箱登录和注册自动登录成功后安全整页回跳；弹窗成功后父页面整页回跳；退出和注销明确成功后整页前往登录页。失败在当前操作处反馈，不伪造退出或重复发送写操作。
- `auth-navigation.ts` 启动时订阅原生 session store，只比较 user ID 与 session ID。首次响应建立基线，后续明确身份变化整页导航；网络错误不当作退出。使用统一浏览器 replace，保留安全 source、查询与锚点；认证入口不会回跳自身。导航开始后中止当前页面受保护请求并卸载业务树，防止卸载前晚到数据写回。其他标签页通过原生 SDK 广播或焦点刷新检测身份变化，不另建用户广播协议。BFCache 恢复时重新加载，避免恢复旧账号内存。
- `authorized-fetch.ts` 通过原生 `token()` 获取 JWT，只保留内存缓存和同会话的在途 Promise。按请求需要在到期前两分钟更新；核对 JWT sub 与当前用户，禁止把其他标签页新账号的凭据绑定到旧账号。
- `authorized-fetch.ts` 继续承接 Get/request/Socket 所需凭据。业务接口只在明确认证前置拒绝、请求体可重放、原会话仍一致时重试一次。普通 403、网络与服务端错误不重试写操作；凭据获取明确返回 401 或最终认证拒绝时重新确认原生会话，确认失效才导航。
- 删除业务清理注册表和恢复队列。QueryClient、Jotai、JWT 内存随整页重建；组件自己的 Effect cleanup/pagehide 释放上传、Socket、媒体和确认框。上传常驻组件按原生会话恢复本账号持久记录，恢复需服务端校验归属，离开页面不删除续传记录。
- 现有异步写回检查复用原生 session ID，删除自建 generation 递增机制。导航期间所有旧作用域失效；页面无需理解认证内部字段。普通刷新离开时保留上传提醒，身份导航不被旧上传的 beforeunload 提示阻塞。
- 表单只管理自身提交状态；useSession.isPending 只代表会话加载。API Key、资源权限与 JWT 服务端校验规则不变，不操作真实账号和生产数据。

## 验证与边界

检查邮箱与 OAuth 成功回跳、退出、注销、首次恢复、其他标签页身份变化、正常续期不刷新、凭据合并、单次安全重试及上传记录归属。执行变更范围 lint、类型检查和构建，并在可用环境做隔离运行验证；不创建或修改测试文件。整页刷新不撤销服务端已执行操作；真实 OAuth、SMTP、实际设备和生产行为未经验证时如实说明。

本方案取代此前不刷新页面的账号切换协调设计；历史记录仅用于追溯。

## 本轮验证结果（2026-11-12）

- 原生客户端、JWT、导航、请求层、路由守卫、登录目录、上传生命周期及 Socket atom 的 ESLint 通过。
- 扩大到工作区 58 个已变更源码文件，与 HEAD 同路径代码逐项比对，没有增加 lint 报错；仍有既有的 set-state-in-effect、refs、immutability 报错，未借此次认证重构修改无关逻辑。
- 客户端使用 ES2022/DOM/DOM.Iterable 类型库检查通过。默认 ES2020 类型库仍有三处既有 Array.at 报错（文件面包屑两处、会议评论滚动一处）。
- 生产构建通过；保留 Vite 配置 __dirname 的已有未来兼容性提示。git diff --check 通过。
- 使用已安装 Better Auth 原生客户端，在内存中载入当前 TypeScript 模块并替换网络与浏览器导航，完成 13 组隔离验证：首次恢复、普通资料/续期刷新、网络失败、确认失效、邮箱成功/失败与安全 source、退出成功/失败、JWT 并发缓存及近到期更新、明确拒绝最多重试一次、无标记或不可重放请求不重试、晚到响应/跨账号 JWT 拦截、同账号新 Session 重建、OAuth 弹窗取消/完成、注销、BFCache 恢复。
- 隔离验证未创建测试文件，使用虚构会话及响应；OAuth 弹窗结果是模拟输入，没有执行真实授权、账号注销或生产写入。
- Static review 覆盖整页导航去重、匿名后台刷新保留表单、旧会话响应隔离、上传 owner 绑定和卸载释放、资源权限与注销确认语义；未修改品牌、控件样式或 Desktop/Mobile 布局。没有实际浏览器/设备交互证据，不将构建或模拟验证视为真实登录、OAuth、上传与媒体验收。

## 文件收敛与原生 Session（2026-11-12 补充）

- auth 目录保留 auth-client.ts、auth-actions.ts、auth-navigation.ts、authorized-fetch.ts 四个文件，不增设转导出入口。
- 删除 account-scope.ts 及自定义 AccountScope 数据类型。业务异步操作直接引用原生 Session；必要的当前会话检查与文档导航边界放在 auth-navigation.ts。移除 Scope 命名及重复身份结构，保留旧任务失效语义。
- 账号查询 key 由笔记、文件、标签、会议各自的 key 定义直接包含 user ID，删除纯数组拼接的 accountQueryKey 包装。
- JWT 获取、缓存、HTTP 请求合并到 authorized-fetch.ts；Socket 从同一模块获取凭据。认证动作结果类型并入 auth-actions.ts。
- OAuth 是浏览器 window.open 授权窗口，不能作为站内 Dialog 渲染提供方页面。openOAuthPopup 仅供认证动作调用，因此作为 auth-actions.ts 私有函数保留；既有 MeetingLoginModal 和登录按钮继续属于 React 组件。保留同步打开、同源随机标记、超时/关闭取消、pagehide 清理与移动端整页回退。
