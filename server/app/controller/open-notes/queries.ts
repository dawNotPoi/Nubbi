import { httpError } from "@/common/http-error";
import { buildPaginationResult, type PaginationResult } from "@/common/pagination";
import Note, { type NoteEntity } from "@/models/note";
import {
  PUBLICATION_QUERY_TIMEOUT,
  publicationFilter,
  type PublicationGrant,
  type PublicationScopeInput,
} from "@/services/note/publication-scope";
import type { FilterQuery } from "mongoose";
import { presentPublishedNote, type PublishedRecord } from "./presentation";
import type {
  PublishedNote,
  PublishedNoteIndexEntry,
  PublishedNoteListInput,
  PublishedNotePageInput,
  PublishedNoteSummary,
} from "./types";

// 父标识仅供本页的标题批查使用。元数据仅投影摘要，绝不返回完整对象。
const DISPLAY_FIELDS = {
  parentId: 1,
  title: 1,
  tags: 1,
  cover: 1,
  author: 1,
  date: 1,
  createdAt: 1,
  updatedAt: 1,
  meta: {
    $filter: {
      input: { $cond: [{ $isArray: "$meta" }, "$meta", []] },
      as: "entry",
      cond: { $eq: ["$$entry.key", "excerpt"] },
    },
  },
};

const SUMMARY_FIELDS = {
  ...DISPLAY_FIELDS,
  content: { $substrCP: [{ $ifNull: ["$content", ""] }, 0, 800] },
};

/**
 * 只查直接父级，并以同一公开范围重新验证可见性。不会回溯更高层级寻找替代标题。
 * @param scope 包含账号、目录、公开状态和必需标签的固定条件。
 * @param records 本次结果中的笔记。
 * @returns 允许展示的父标题，缺失或不可见时映射中没有该项。
 */
async function readParentTitles(
  scope: FilterQuery<NoteEntity>,
  records: PublishedRecord[],
): Promise<Map<string, string>> {
  const ids = new Set<string>();
  for (const { parentId } of records) {
    if (parentId) ids.add(String(parentId));
  }
  if (!ids.size) return new Map();
  const parents = await Note.find({ ...scope, _id: { $in: [...ids] } })
    .select({ _id: 1, title: 1 })
    .maxTimeMS(PUBLICATION_QUERY_TIMEOUT)
    .lean();
  return new Map(parents.map(({ _id, title }) => [String(_id), title]));
}

/**
 * 按标题或标签做字面搜索，访客选择的标签只能叠加到必需标签之上。
 * @param grant 认证后的目录授权。
 * @param input 已校验的分页和筛选条件。
 * @returns 不包含正文或内部字段的笔记分页。
 */
export async function listPublishedNotes(
  grant: PublicationGrant,
  input: PublishedNoteListInput,
): Promise<PaginationResult<PublishedNoteSummary>> {
  const scope = await publicationFilter(grant, input);
  const filter = { ...scope };
  if (input.tag) filter.$and = [{ tags: input.tag }];
  if (input.q) {
    const search = new RegExp(input.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ title: search }, { tags: search }];
  }
  const direction = input.order === "oldest" ? 1 : -1;
  const [records, total] = await Promise.all([
    Note.find(filter)
      .select(SUMMARY_FIELDS)
      .sort(input.order === "updated"
        ? { updatedAt: -1, _id: -1 }
        : { createdAt: direction, _id: direction })
      .skip(input.offset)
      .limit(input.limit)
      .maxTimeMS(PUBLICATION_QUERY_TIMEOUT)
      .lean(),
    Note.countDocuments(filter).maxTimeMS(PUBLICATION_QUERY_TIMEOUT),
  ]);
  const parentTitles = await readParentTitles(scope, records);
  const items = records.map((record) => presentPublishedNote(record, parentTitles));
  return buildPaginationResult(items, total, input);
}

/**
 * 撤回、移出目录、未公开或不存在的笔记统一返回相同错误。
 * @param grant 认证后的目录授权。
 * @param id 待查看的笔记标识。
 * @param input 可选的目录核对与必需标签。
 * @returns 公开笔记的正文和显式填写的摘要。
 */
export async function getPublishedNote(
  grant: PublicationGrant,
  id: string,
  input: PublicationScopeInput,
): Promise<PublishedNote> {
  const scope = await publicationFilter(grant, input);
  const record = await Note.findOne({ ...scope, _id: id })
    .select({ ...DISPLAY_FIELDS, content: 1 })
    .maxTimeMS(PUBLICATION_QUERY_TIMEOUT)
    .lean();
  if (!record) {
    throw Object.assign(httpError(404, "笔记不存在或尚未公开"), {
      errorCode: "PUBLISHED_NOTE_NOT_FOUND",
    });
  }
  const parentTitles = await readParentTitles(scope, [record]);
  return { ...presentPublishedNote(record, parentTitles, "explicit"), content: record.content || "" };
}

/**
 * 按稳定标识分页，只读标识和时间。旧笔记缺少时间时回退到标识的生成时间。
 * @param grant 认证后的目录授权。
 * @param input 授权核对、必需标签和分页参数。
 * @returns 已公开笔记的轻量索引。
 */
export async function listPublishedNoteIndex(
  grant: PublicationGrant,
  input: PublishedNotePageInput,
): Promise<PaginationResult<PublishedNoteIndexEntry>> {
  const scope = await publicationFilter(grant, input);
  const [records, total] = await Promise.all([
    Note.find(scope)
      .select({
        _id: 1,
        updatedAt: { $ifNull: ["$updatedAt", { $ifNull: ["$createdAt", "$date"] }] },
      })
      .sort({ _id: 1 })
      .skip(input.offset)
      .limit(input.limit)
      .maxTimeMS(PUBLICATION_QUERY_TIMEOUT)
      .lean(),
    Note.countDocuments(scope).maxTimeMS(PUBLICATION_QUERY_TIMEOUT),
  ]);
  const items = records.map(({ _id, updatedAt }) => ({
    id: _id.toHexString(),
    updatedAt: (updatedAt ?? _id.getTimestamp()).toISOString(),
    published: true as const,
  }));
  return buildPaginationResult(items, total, input);
}
