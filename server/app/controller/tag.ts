import { buildPaginationResult, type PaginationInput, type PaginationResult } from "@/common/pagination";
import { httpError } from "@/common/http-error";
import note from "@/models/note";
import tag from "@/models/tag";
import { getDefaultTagColor, type NoteTagDefinition } from "../../../shared/note-tag-color";

const normalizeTagName = (name: unknown) =>
  typeof name === "string" ? name.trim() : "";

/** @param userId 账号。@param pagination 分页参数。@returns 标签目录分页，旧数据在数据库聚合去重。 */
export const listTagDefinitions = async (
  userId: string,
  pagination: PaginationInput,
): Promise<PaginationResult<NoteTagDefinition>> => {
  const [result] = await note.aggregate<{ items: NoteTagDefinition[]; totals: { count: number }[] }>([
    { $match: { userId, deletedAt: null } },
    { $unwind: "$tags" },
    { $match: { tags: { $type: "string" } } },
    { $project: { name: { $trim: { input: "$tags" } } } },
    { $match: { name: { $ne: "" } } },
    { $group: { _id: "$name" } },
    { $unionWith: { coll: tag.collection.name, pipeline: [
      { $match: { userId } }, { $project: { _id: "$name", color: 1 } },
    ] } },
    { $group: { _id: "$_id", color: { $max: "$color" } } },
    { $sort: { _id: 1 } },
    { $facet: {
      items: [{ $skip: pagination.offset }, { $limit: pagination.limit }, { $project: { _id: 0, name: "$_id", color: 1 } }],
      totals: [{ $count: "count" }],
    } },
  ]);
  const items = result?.items.map(({ name, color }) => ({ name, color: color ?? getDefaultTagColor(name) })) ?? [];
  return buildPaginationResult(items, result?.totals[0]?.count ?? 0, pagination);
};

/**
 * @param userId 标签所属账号。
 * @param pagination 分页参数。
 * @returns 供原有客户端和 MCP 使用的标签名分页。
 */
export const listTags = async (userId: string, pagination: PaginationInput): Promise<PaginationResult<string>> => {
  const page = await listTagDefinitions(userId, pagination);
  return { ...page, items: page.items.map(({ name }) => name) };
};

/**
 * @param userId 标签所属账号。
 * @param name 标签名称。
 * @returns 已登记的标签名称，空名称返回 null。
 */
export const createTag = async (
  userId: string,
  name: string,
): Promise<string | null> => {
  const cleanName = normalizeTagName(name);
  if (!cleanName) return null;

  await tag.findOneAndUpdate(
    { userId, name: cleanName },
    { $setOnInsert: { color: getDefaultTagColor(cleanName) } },
    { upsert: true },
  );

  return cleanName;
};

/** 历史笔记可能按原始输入保存名称；按完整字面量匹配，兼容两端空白。 */
function storedTagName(name: string): RegExp {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^\\s*${escaped}\\s*$`);
}

/** @param userId 账号。@param definition 现有标签名和目标色组。@returns 更新后的标签。 */
export async function updateTagColor(userId: string, definition: NoteTagDefinition): Promise<NoteTagDefinition> {
  const { name, color } = definition;
  const updated = await tag.updateOne({ userId, name }, { $set: { color } });
  if (!updated.matchedCount) {
    if (!await note.exists({ userId, deletedAt: null, tags: storedTagName(name) })) {
      throw httpError(404, "标签已不存在");
    }
    await tag.updateOne({ userId, name }, { $set: { color } }, { upsert: true });
  }
  return definition;
}

/** @param userId 账号。@param name 目录名称。@returns 是否已完成删除。 */
export const deleteTag = async (
  userId: string,
  name: string,
): Promise<boolean> => {
  const cleanName = normalizeTagName(name);
  if (!cleanName) return false;

  const storedName = storedTagName(cleanName);
  await note.updateMany(
    { userId, tags: storedName },
    { $pull: { tags: storedName } },
  );
  await tag.deleteOne({ userId, name: cleanName });

  return true;
};

/**
 * 将标签名称记录到用户的标签库中。
 *
 * 写入前会去除首尾空格、忽略空标签并合并重复项，然后通过 upsert 幂等写入。
 * 此操作不会修改 Note 文档，也不会删除已不再被任何笔记使用的标签记录。
 * @param userId 标签所属账号。
 * @param tagNames 本次写入笔记的标签名。
 * @returns 标签登记完成。
 */
export const recordUserTags = async (
  userId: string,
  tagNames?: readonly string[] | null,
): Promise<void> => {
  if (!tagNames?.length) return;

  const uniqueNames = Array.from(
    new Set(tagNames.map(normalizeTagName).filter(Boolean)),
  );

  if (!uniqueNames.length) return;

  await tag.bulkWrite(
    uniqueNames.map((name) => ({
      updateOne: {
        filter: { userId, name },
        update: { $setOnInsert: { color: getDefaultTagColor(name) } },
        upsert: true,
      },
    })),
  );
};
