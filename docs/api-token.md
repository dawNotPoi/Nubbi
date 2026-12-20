# 长期 API Token 使用说明

长期 API Token 用于外部程序以某个用户的身份调用业务接口，无需浏览器登录态。

## 生成 Token

1. 登录 Nubbi，从电脑左下角账户菜单或手机「更多」进入**密钥管理**。
2. 选择用途「公开笔记只读」「通用 API」或「MCP Agent」，输入名称和有效期。公开笔记只读还需选择一个目录。点击**创建密钥**。
3. **立即复制保存密钥**（`nb_` 开头）。明文只显示一次。
4. 泄露或不再使用时，在同一界面删除该密钥，删除**立即生效**。

## 调用方式

请求头携带 `x-api-key`：

```bash
curl https://<服务端地址>/note/all -H "x-api-key: nb_xxxxxxxx..."
```

- Token 等同于该用户的账号凭证，请保管在服务端环境变量或密钥管理中，**不要**写进前端代码或提交到仓库。
- 限流：每个 Token **300 次/分钟**，超出后返回错误，窗口重置后恢复。
- 401 统一返回 `{"code":0,"message":"Unauthorized"}`，不区分无效/过期/已删除；收到 401 应提示用户重新生成 Token。

## 可用接口范围

数据按 Token 所属用户隔离。公开笔记只读密钥由 `POST /auth/api-key/published-notes` 签发，绑定 `rootNoteId`，仅授予 `publishedNotes:read`，不能读取私有笔记或使用下列管理接口。通用 API Token 保持现有业务访问能力。MCP Agent Token 的固定权限如下。

- 可读取全部本人笔记；
- 只可创建或修改 `source=agent` 的笔记；
- 可移动、归档、移入回收站和恢复 Agent 笔记；
- 不可发布、永久删除，也不可访问文件或会议接口。

仅未声明受限用途且没有 permissions 的历史密钥按通用密钥处理。旧版受限密钥不自动放宽权限。

MCP Agent Token 通过 `/mcp-api/*` 访问笔记，旧 `/note/*` 路由返回 403。以下为通用 API Token 的可用范围。

| 前缀 | 说明 |
|---|---|
| `/note/*` | 笔记查询与 CRUD |
| `/tag/*` | 标签管理 |
| `/file/*` | 文件管理 |
| `/meeting/*` | 会议 |

**不可访问**：`/auth/*`（注销账号、改密码等敏感操作）与 `/api/auth/*`（含创建新 Token）——这些始终要求真实登录态，Token 无法用自己创建新 Token。

统一响应格式：`{"code": 1, "message": "...", "data": ...}`，`code === 0` 表示失败。

通用密钥或登录用户需要公开或撤回单篇笔记时，使用 `PUT /note/publish` 并提交 `noteId` 和布尔值 `published`。`PUT /note/properties` 携带 `published` 将返回 400，整次更改不写入。带密码的笔记只能撤回。

### 指定目录的公开笔记

密钥绑定本人一个目录，仅允许读取其下逐篇主动公开、未删除且无密码的笔记。授权不会改变任何笔记的公开状态。根笔记本身不返回，私密目录的标题和 ID 不对外提供。带密码或已删除的分支不可读。目录绑定不可通过请求参数改写。

| 接口 | 数据 |
|---|---|
| `GET /open/notes` | 公开摘要，支持分页、关键词、标签和排序 |
| `GET /open/notes/:id` | 公开详情，范围外与不存在统一返回 404 |
| `GET /open/notes/index` | ID、更新时间、公开标记，每页最多 1,000 条 |

三者均支持可选的 `rootNoteId` 一致性核对及 `requiredTag` 额外标签约束。授权目录失效或根不一致时拒绝访问。接口只接受有目录绑定的公开笔记只读密钥。通用密钥、MCP、旧的无目录只读密钥以及登录态均不能代替。旧的受限密钥需重新签发。

```ts
const res = await fetch(`${API_BASE}/open/notes`, {
  headers: { "x-api-key": process.env.NUBBI_API_KEY! },
  redirect: "error",
  cache: "no-store",
});
if (!res.ok) throw new Error("无法读取已授权的公开笔记");
const { data } = await res.json();
```

### MCP server 对接注意

- stdio 通过环境变量 `NUBBI_API_KEY` 注入 Token；远程 HTTP 在每次请求使用 `Authorization: Bearer <token>`；
- MCP Server 将 Token 转发给主服务 `/mcp-api/*`，不要把 Token 放入提示词或 Tool 参数；
- 同一 MCP Token 可用于 stdio 和 HTTP，但建议每个部署单独创建，以便独立撤销和审计；
- 收到 401 时向用户提示「请在 Nubbi 的密钥管理中重新生成 Token」，不要静默重试；
- 注意 300 次/分钟的限流，批量操作时控制并发。

## 实现说明（服务端）

- 基于 better-auth 的 `apiKey` 插件（`server/app/lib/auth.ts`），key 以 SHA-256 哈希存储在 `apikey` 集合；
- 校验入口为 `requireAuthWithApiKey` 中间件（`server/app/middleware/session.ts`）：普通业务接口带 `x-api-key` 时走 `auth.api.verifyApiKey`，否则可使用 session/JWT。`/open/notes` 只接受指定用途的密钥；
- 已显式关闭插件的 `sessions from api keys` 行为（`disableSessionForAPIKeys: true`），Token 无法触达 better-auth 自身端点。
- 认证前置守卫拒绝外部 `/api-key/create`、`/api-key/update` 请求中的归属、目录与权限字段。创建时不可写入保留用途，更新时不可改写密钥元数据。
