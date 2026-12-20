import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import type { ApiKeySummary, CreateApiKeyInput } from "@shared/contracts/apiKey";
import { readApiKeyDirectory } from "@/services/auth/api-key-directory";
import { loadPublicationTree } from "@/services/note/publication-scope";
import {
  createMcpPermissions,
  MCP_TOKEN_METADATA,
} from "@/lib/mcpPolicy";

/**
 * 取出供管理弹窗使用的当前账号目录。
 * @param userId 认证中间件提供的唯一账号 ID。
 * @returns 已去除密钥和内部字段的列表。
 */
export async function listAccountApiKeys(userId: string): Promise<ApiKeySummary<Date>[]> {
  const database = await db;
  if (!database) throw new Error("认证数据库未就绪");
  return readApiKeyDirectory(database, userId);
}

/** 受限密钥仅在本次签发时返回明文。 */
type CreateScopedApiKeyResult = Awaited<
  ReturnType<typeof auth.api.createApiKey>
>;

/**
 * 为已认证用户签发受限密钥，不转发外部请求上下文。
 * @param userId 路由认证后取得的账号 ID，不接受请求体指定归属。
 * @param input 已校验的名称和有效期。
 * @param policy 固定路由生成的受限策略。
 * @returns 新建的受限密钥。
 */
const createScopedApiKey = (
  userId: string,
  input: CreateApiKeyInput,
  policy: { metadata: Record<string, unknown>; permissions: Record<string, string[]> },
): Promise<CreateScopedApiKeyResult> =>
  auth.api.createApiKey({
    body: {
      configId: "default",
      name: input.name,
      expiresIn: input.expiresIn,
      userId,
      ...policy,
    },
  });

/**
 * 使用现行 MCP 策略签发代理密钥。
 * @param userId 已认证账号。
 * @param input 名称和有效期。
 * @returns 新建的代理密钥。
 */
export function createMcpApiKey(userId: string, input: CreateApiKeyInput): Promise<CreateScopedApiKeyResult> {
  return createScopedApiKey(userId, input, {
    metadata: MCP_TOKEN_METADATA,
    permissions: createMcpPermissions(),
  });
}

/**
 * 先确认本人目录及祖先路径可用，再签发仅能读取已公开后代的密钥。
 * @param userId 已认证账号。
 * @param input 名称、有效期和授权目录。
 * @returns 与该目录绑定的只读密钥。
 */
export async function createPublishedNotesKey(
  userId: string,
  input: CreateApiKeyInput & { rootNoteId: string },
): Promise<CreateScopedApiKeyResult> {
  const { rootNoteId } = input;
  await loadPublicationTree({ userId, rootNoteId });
  return createScopedApiKey(userId, input, {
    metadata: { kind: "published-notes", rootNoteId },
    permissions: { publishedNotes: ["read"] },
  });
}
