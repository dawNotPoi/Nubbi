import type { ApiKeySummary } from "@shared/contracts/apiKey";
import type { Db, ObjectId } from "mongodb";
import { resolveApiKeyOwnerId } from "./api-key-ownership";
import { isPublicationKey, publicationRoot, readPolicyRecord } from "./api-key-policy";

interface StoredKey {
  _id: ObjectId | string;
  configId: string;
  referenceId: string;
  userId?: unknown;
  name?: string;
  start?: string;
  createdAt?: Date;
  lastRequest?: Date;
  expiresAt?: Date;
  metadata?: unknown;
  permissions?: unknown;
}

/**
 * 旧记录的元数据可能缺失，目录可用固定权限补全用途，不能据此放宽请求授权。
 * @param metadata 记录声明的元数据。
 * @param permissions 解析后的资源权限。
 * @returns 管理界面使用的用途与目录绑定，旧密钥缺失根时标为受限失效项。
 */
function directoryMetadata(
  metadata: Record<string, unknown> | null,
  permissions: Record<string, unknown> | null,
): ApiKeySummary["metadata"] {
  if (isPublicationKey(metadata, permissions)) {
    const rootNoteId = publicationRoot(metadata, permissions);
    return rootNoteId ? { kind: "published-notes", rootNoteId } : { kind: "published-notes" };
  }
  return { kind: metadata?.kind === "mcp" ? "mcp" : "general" };
}

/**
 * 用归属索引和字段投影读取目录，避开插件通用查询的默认条数上限。
 * @param database 已通过认证库启动检查的数据库。
 * @param userId 会话中确认的账号 ID。
 * @returns 当前账号可展示的全部密钥摘要。
 */
export async function readApiKeyDirectory(database: Db, userId: string): Promise<ApiKeySummary<Date>[]> {
  const records = await database.collection<StoredKey>("apikey").find({ referenceId: userId, configId: "default" }, {
    projection: { _id: 1, referenceId: 1, userId: 1, name: 1, start: 1, createdAt: 1, lastRequest: 1, expiresAt: 1, metadata: 1, permissions: 1 },
  }).toArray();
  return records.flatMap(record => {
    if (resolveApiKeyOwnerId(record) !== userId) return [];
    const metadata = readPolicyRecord(record.metadata);
    const permissions = readPolicyRecord(record.permissions);
    return [{
      id: String(record._id), name: record.name ?? null, start: record.start ?? null,
      createdAt: record.createdAt ?? null, lastRequest: record.lastRequest ?? null, expiresAt: record.expiresAt ?? null,
      metadata: directoryMetadata(metadata, permissions),
      permissions: permissions ?? readPolicyRecord(metadata?.permissions),
    }];
  });
}
