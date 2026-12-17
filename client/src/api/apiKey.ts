import type { ApiKeyPurpose, ApiKeySummary, CreateApiKeyInput } from "@shared/contracts/apiKey";
import { authClient } from "@/lib/auth/auth-client";
import request from "./request";

/**
 * 目录的历史字段由服务端统一转换，缺少标识的记录不能用于删除。
 * @returns 当前账号可以管理的密钥摘要。
 */
export async function getApiKeyDirectory(): Promise<ApiKeySummary[]> {
  const entries = await request<ApiKeySummary[]>("auth/api-key/directory");
  if (!Array.isArray(entries)) throw new Error("密钥目录格式无效");
  return entries.filter((entry) => typeof entry?.id === "string");
}

/**
 * MCP 密钥由服务端分配固定权限，普通密钥直接走账号 SDK。
 * @param purpose 密钥用途。
 * @param input 名称和可选有效期。
 * @returns 仅供本次展示的完整密钥，缺失时由弹窗提示核对目录。
 */
export async function createApiKey(
  purpose: ApiKeyPurpose,
  input: CreateApiKeyInput,
): Promise<string | null> {
  if (purpose === "mcp") {
    const result = await request<{ key: string }>("auth/api-key/mcp", input);
    return result?.key || null;
  }
  const { data, error } = await authClient.apiKey.create(input);
  if (error) throw new Error(error.message || "Token 创建失败");
  return data?.key || null;
}

/**
 * 删除前由调用方确认目标，SDK 失败时保留原错误提示。
 * @param keyId 当前账号目录中的密钥标识。
 * @returns 删除成功后完成。
 */
export async function deleteApiKey(keyId: string): Promise<void> {
  const { error } = await authClient.apiKey.delete({ keyId });
  if (error) throw new Error(error.message || "Token 删除失败");
}
