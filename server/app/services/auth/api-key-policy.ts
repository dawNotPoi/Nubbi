import type { ApiKeyContext } from "./types";

/**
 * 兼容插件历史版本存下的对象、JSON 字符串和二次序列化记录。
 * @param value 元数据或资源权限字段。
 * @returns 解析后的对象，无法识别时返回空值。
 */
export function readPolicyRecord(value: unknown): Record<string, unknown> | null {
  let parsed = value;
  for (let depth = 0; typeof parsed === "string" && depth < 2; depth++) {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return null;
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  return parsed as Record<string, unknown>;
}

/** 旧记录可能只在元数据里留下权限，指纹仅用于限制用途，不能据此授权。 */
function hasPublicationResource(permissions: Record<string, unknown> | null): boolean {
  return permissions !== null &&
    (Object.hasOwn(permissions, "publishedNotes") || Object.hasOwn(permissions, "blog"));
}

/**
 * 已退役的用途、缺失绑定的旧密钥也必须保留受限身份，禁止转为通用密钥。
 * @param metadata 验证后的元数据或目录中的存储记录。
 * @param permissions 资源权限。
 * @returns 是否受公开笔记只读策略约束。
 */
export function isPublicationKey(
  metadata: Record<string, unknown> | null,
  permissions: Record<string, unknown> | null,
): boolean {
  return metadata?.kind === "published-notes" ||
    metadata?.kind === "blog" ||
    metadata?.rootNoteId !== undefined ||
    hasPublicationResource(permissions) ||
    hasPublicationResource(readPolicyRecord(metadata?.permissions));
}

/**
 * 单一只读权限和有效根缺一不可，历史用途或混合权限不能进入开放接口。
 * @param metadata 服务端签发的元数据。
 * @param permissions 资源权限。
 * @returns 符合当前策略的目录标识，无有效绑定时返回空值。
 */
export function publicationRoot(
  metadata: Record<string, unknown> | null,
  permissions: Record<string, unknown> | null,
): string | null {
  if (metadata?.kind !== "published-notes" || !permissions) return null;
  const { rootNoteId } = metadata;
  const actions = permissions.publishedNotes;
  if (
    Object.keys(permissions).length !== 1 ||
    !Array.isArray(actions) || actions.length !== 1 || actions[0] !== "read" ||
    typeof rootNoteId !== "string" || !/^[a-f\d]{24}$/i.test(rootNoteId)
  ) return null;
  return rootNoteId.toLowerCase();
}

/**
 * 只有无权限限制的通用密钥可用于普通业务。受限密钥即使缺失权限记录也不得升级。
 * @param key 验证后的密钥上下文。
 * @returns 是否允许沿用历史通用密钥的权限。
 */
export function isGeneralApiKey(key: ApiKeyContext | undefined): boolean {
  return key?.permissions === null &&
    key.metadata?.kind !== "mcp" &&
    !isPublicationKey(key.metadata, key.permissions);
}
