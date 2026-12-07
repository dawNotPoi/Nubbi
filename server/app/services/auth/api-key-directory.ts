import type { Db, ObjectId } from "mongodb";
import { resolveApiKeyOwnerId } from "./api-key-ownership";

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

/** 供管理界面展示的白名单字段，完整凭证不进入查询结果。 */
export interface ApiKeySummary {
  id: string;
  name: string | null;
  start: string | null;
  createdAt: Date | null;
  lastRequest: Date | null;
  expiresAt: Date | null;
  metadata: { kind: "mcp" | "general" };
  permissions: Record<string, unknown> | null;
}

/** 兼容插件历史版本存下的对象、JSON 字符串和二次序列化记录。 */
function readObject(value: unknown): Record<string, unknown> | null {
  let parsed = value;
  for (let depth = 0; typeof parsed === "string" && depth < 2; depth++) {
    try { parsed = JSON.parse(parsed); } catch { return null; }
  }
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
}

/**
 * 用归属索引和字段投影读取目录，避开插件通用查询的默认条数上限。
 * @param database 已通过认证库启动检查的数据库。
 * @param userId 会话中确认的账号 ID。
 * @returns 当前账号可展示的全部密钥摘要。
 */
export async function readApiKeyDirectory(database: Db, userId: string): Promise<ApiKeySummary[]> {
  const records = await database.collection<StoredKey>("apikey").find({ referenceId: userId, configId: "default" }, {
    projection: { _id: 1, referenceId: 1, userId: 1, name: 1, start: 1, createdAt: 1, lastRequest: 1, expiresAt: 1, metadata: 1, permissions: 1 },
  }).toArray();
  return records.flatMap(record => {
    if (resolveApiKeyOwnerId(record) !== userId) return [];
    const metadata = readObject(record.metadata);
    return [{
      id: String(record._id), name: record.name ?? null, start: record.start ?? null,
      createdAt: record.createdAt ?? null, lastRequest: record.lastRequest ?? null, expiresAt: record.expiresAt ?? null,
      metadata: { kind: metadata?.kind === "mcp" ? "mcp" : "general" },
      permissions: readObject(record.permissions) ?? readObject(metadata?.permissions),
    }];
  });
}
