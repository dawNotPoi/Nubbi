/** 申请密钥只提交名称和有效秒数，归属和权限由服务端决定。 */
export interface CreateApiKeyInput {
  name: string;
  expiresIn?: number;
}

/** 通用 API 密钥与受限的 MCP 密钥使用不同的创建入口。 */
export type ApiKeyPurpose = "mcp" | "general";

/** 目录只提供可展示的摘要。完整密钥仅在创建成功时返回一次。 */
export interface ApiKeySummary<TDate = string> {
  id: string;
  name: string | null;
  start: string | null;
  createdAt: TDate | null;
  lastRequest: TDate | null;
  expiresAt: TDate | null;
  metadata: { kind: ApiKeyPurpose };
  permissions: Record<string, unknown> | null;
}
