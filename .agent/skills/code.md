# 架构与编码规范

> 生效路径：`server/**`、`client/**`、`shared/**`。全局红线（≤1500 行、无 `any`、中文注释、禁测试文件等）见 `AGENTS.md`。

## 一、通用命名与注释

### 命名规则

| 对象 | 规则 | 示例 |
| --- | --- | --- |
| 模块级纯值常量（数字/字符串/正则/常量 Set） | `UPPER_SNAKE_CASE` | `MAX_MODEL_TURNS = 8` |
| Schema、可变状态（Map/缓存）、实例、路径拼接、箭头函数 | `camelCase` | `messageSchema`、`clientCache` |
| 类、React 组件、复合组件包目录 | `PascalCase` | `MeetingSession/`、`LoginForm.tsx` |
| 独立 Hook | `useXxx.ts` | `useMeetingPing.ts` |
| 模型、纯函数工具、领域引擎目录 | `camelCase` | `connectionStatus.ts`、`rtc/` |

### 注释与 JSDoc

- 注释必须用中文，说明业务意图、约束或非显而易见原因，不复述代码。
- 公开/导出函数必须写 JSDoc 并注明 `@param` / `@returns`；导出类型/接口/常量/atom 简述用途；内部函数涉及状态变更、边界处理或副作用时同样补全。

```ts
/**
 * 把长文本切分后逐段推送，提升前端流式渲染体验。
 * @param text 待推送的完整文本。
 * @param emit 逐段发送事件的回调。
 * @returns 无返回值。
 */
```

---

## 二、服务端（`server/`）

- **分层边界**：严格走 `Route → Controller → Service/Model`，禁止跳层。`common/` 仅放无业务依赖的复用能力；请求 Schema、DTO 放对应路由或模块附近。
- **类型化路由注册器**：普通 JSON API 统一使用类型化注册器，固定执行「权限校验 → 认证用户 → Zod 解析 → Handler → 统一响应」。
  - `body` / `query` / `params` 类型必须由 Zod Schema 自动推导，禁止类型断言绕过校验。
  - 每个请求部分只解析一次，禁止重复 `parse()`。
  - 文件下载、流式响应、Webhook 可用原生 Express，须注释说明原因。

```ts
noteRoutes.post('/create', {
  action: 'create',
  body: createNoteBodySchema,
  message: 'create success',
  handler: ({ actor, body }) => createUserNote({ userId: actor.id, input: body }),
});
```

- **校验与响应**：业务统一走 `zod/v3` API；JSON 统一返回 `{ code: 1, data, message: '' }`（成功）或 `{ code: 0, message: '描述' }`（失败，配对应 HTTP 状态码）。
- **DB 与环境变量**：只从内部模块导入，禁止直接使用 `process.env`。

```ts
import mongoose from '@/lib/db';
import { env } from '@/lib/env';
```

---

## 三、客户端（`client/`）

### 目录与组件封装

- **归属边界**：页面专属放 `views/<ViewName>/`；跨页业务组件放 `components/<domain>/`；基础无业务控件放 `components/ui/`；共享 Hook 放 `hooks/`；共享非 UI 逻辑放 `lib/<domain>/`；请求与全局状态分别放 `api/`、`store/`。详细边界见 `docs/infrastructure/client-directory-plan.md`。
- **强约束**：禁止新建顶层 `component/`、`features/` 或旧路径转导出壳；共享层禁止反向导入 `views/`。
- **组件树封装**：新增或重构页面及复合组件严格遵守 `.agent/skills/client-component-architecture/SKILL.md`（`PascalCase/` 目录 + `index.tsx` 单主组件默认导出、私有子组件/Hook/模型/`style.css` 就近下沉、纯 TS 领域引擎与 `hooks/` 分离、禁多导出桶与跨兄弟包穿透、`Route.tsx` 仅引入 `views/<ViewName>`）。
- **存量豁免**：`client/src/views/login/**` 沿用已确认目录与命名约定（详见 `docs/auth/PRD.md`「登录页目录与职责」），不在无关任务中批量改名。
- **职责分离**：业务逻辑提取到自定义 Hook 或纯 TS 模型，组件只负责渲染；私有子组件在模块顶层声明，禁止定义在父组件函数体内导致重挂载。

### 状态与请求

- **服务端状态**：统一使用 **TanStack Query**（按账号/资源维度定义 `queryKey`）。
- **UI 状态**：单视图/输入态留在组件或私有 Hook；跨组件共享 UI 状态使用 **Jotai**（放 `src/store/atom/<module>Atom.ts`），只写用 `useSetAtom`，列表项按需订阅派生值。
- **API 封装**：在 `src/api/<domain>.ts` 调用 `request`、`getJson` 或 `requestRaw`。统一响应由 `api/request.ts` 校验，调用方直接拿业务对象，错误走异常分支并保留业务冲突/拒绝/部分成功语义；Better Auth 原生 SDK、二进制与流式响应沿用各自协议。

---

## 四、跨端契约（`shared/`）

- 前后端共享 DTO/契约放 `shared/contracts/<domain>.ts`，客户端用 `import type` 引入。
- 路由仍由 Zod 运行时解析，`satisfies` 用于静态核对校验输出；数据库模型、查询条件与页面私有状态留在使用端。

```ts
import type { FileListData, FileListParams } from '@shared/contracts/file';
import { getJson } from './request';

/**
 * 获取指定目录的一页文件记录。
 * @param params 可选目录查询条件。
 * @returns 当前目录分页列表与面包屑。
 */
export const listFiles = (params: FileListParams = {}): Promise<FileListData> =>
  getJson('/file/list', params);
```
