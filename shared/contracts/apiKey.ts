/** 仅申请公开笔记只读密钥时提交目录，归属和权限由服务端决定。 */
export interface CreateApiKeyInput {
  name: string;
  expiresIn?: number;
  rootNoteId?: string;
}

/** 通用密钥由账号 SDK 创建，目录只读和 MCP 密钥由各自的受限入口签发。 */
export type ApiKeyPurpose = "general" | "mcp" | "published-notes";

/** 目录只提供可展示的摘要。完整密钥仅在创建成功时返回一次。 */
export interface ApiKeySummary<TDate = string> {
  id: string;
  name: string | null;
  start: string | null;
  createdAt: TDate | null;
  lastRequest: TDate | null;
  expiresAt: TDate | null;
  metadata: { kind: ApiKeyPurpose; rootNoteId?: string };
  permissions: Record<string, unknown> | null;
}
