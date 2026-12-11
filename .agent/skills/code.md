# 编码约定

## 服务端

**路由** — 普通 JSON API 使用类型化路由注册器，只声明权限、Schema、成功消息和 Controller 调用
```ts
noteRoutes.post('/create', {
  action: 'create',
  body: createNoteBodySchema,
  message: 'create success',
  handler: ({ actor, body }) => createUserNote({ userId: actor.id, input: body }),
});
```

- 注册器固定执行“权限校验 → 获取认证用户 → Zod 解析 → Handler → 统一响应”。
- `body`、`query`、`params` 的类型必须由对应 Zod Schema 自动推导，禁止在业务路由中使用类型断言绕过校验。
- 每个请求部分只解析一次，禁止组合验证中间件后再次调用同一个 Schema 的 `parse()`。
- 文件下载、流式响应、Webhook 等非普通 JSON 接口可以使用原生 Express，但应说明原因。

**校验** — 请求契约使用 Zod，Schema 放在对应路由或模块目录附近
```ts
const schema = z.object({ title: z.string().min(1), content: z.string() });
```

**响应格式**
```ts
res.json({ code: 1, data, message: '' });           // 成功
res.status(400).json({ code: 0, message: '描述' }); // 失败
```

**DB / Env** — 只从内部模块导入，不直接用 `process.env`
```ts
import mongoose from '@/lib/db';
import { env } from '@/lib/env';
```

---

## 客户端

**目录职责** — 页面专属内容放在 `views/<page>/` 内，按需设 `components/`、`hooks/`、`model/` 等子目录；组件的私有 Hook 和工具留在组件内部。跨页面共享组件放 `components/<domain>/`，共享 React Hook 放 `hooks/`，共享非 UI 业务能力放 `lib/<domain>/`；请求和全局状态分别归属 `api/`、`store/`。不再创建顶层 `component/`、`features/` 或旧路径转导出壳，禁止共享层反向引用页面内部文件。详细边界见 `docs/infrastructure/client-directory-plan.md`。

**登录模块命名（用户已确认）** — `client/src/views/login/**` 内，组件文件使用 PascalCase（如 `LoginForm.tsx`），独立 Hook、工具和样式文件使用 camelCase（如 `useAuthTask.ts`、`formValidation.ts`、`authShell.css`），入口保留 `index.tsx`。仅供一个组件使用的 Hook 与类型放在对应组件文件中且不导出；`hooks/` 只保留跨表单复用能力，页面直接导航，不通过 Hook 或布局共享邮箱。本次约定不扩展为全仓库重命名，也不改变 CSS 类名或 URL。

**登录组件归属（用户已确认）** — index.tsx 导出共享 AuthLayout，组合 PublicOnlyRoute、AuthShell 和 Outlet；Route.tsx 直接选择 pages/ 下的 LoginPage、RegisterPage、ResetPasswordPage，不使用 kind 分发或 location.key 强制重建。各 Page 组合 AuthCard 与业务表单并持有自己的流程状态。品牌放在 AuthShell 私有组件中，标题放在 AuthCard 私有组件中；第三方按钮和图标仍为 LoginForm 私有实现。共用字段集中于 AuthFields.tsx，不用总控 Hook 返回所有步骤与动作。私有组件在模块顶层声明，避免定义在父组件函数内造成重挂载。

**组件分组（用户已确认）** — 有明确职责分组时使用二级文件夹，避免把组件全部平铺。登录模块 components 按 layout、login、register、resetPassword、verification、shared 组织；三个公开页面放 pages/，表单及私有 Hook 留在对应业务分组；内部验证 Content 与 Form 放在一起。会议室模块（`client/src/views/MeetingRoom/**`）及后续新增或重构的页面与复合组件统一采用**「同名组件包 + `index.tsx` 单组件聚合导出」**：目录名用 `PascalCase`，`index.tsx` 聚合成唯一一个同名主组件默认导出，禁止多组件转导出桶文件，禁止跨兄弟包穿透引用；仅单包使用的 Hook、模型、样式就近放进该包，纯 TS 领域引擎（`media/`、`rtc/`）与 `hooks/` 分离。完整规范、命名速查与自检清单见 `.agent/skills/client-component-architecture/SKILL.md`，`Route.tsx` 只引用 `views/<ViewName>` 入口。

**服务端状态** → TanStack Query
```ts
const { data } = useQuery({ queryKey: ['note', id], queryFn: () => Get('/note', { id }) });
const mutation = useMutation({ mutationFn: (body) => request('/note/create', body) });
```

**UI 状态** → Jotai atom，文件放 `src/store/atom/<module>Atom.ts`
```ts
export const openAtom = atom(false);
```

**API 调用** — 统一用 `src/api/request.ts` 导出的函数
```ts
import { Get, request } from '@/api/request';
if (res.code === 1) { /* 成功 */ }
```

**业务逻辑** — 提取到自定义 hook，组件只做渲染
