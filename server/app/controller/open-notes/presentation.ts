import type { NoteEntity } from "@/models/note";
import type { Types } from "mongoose";
import type { PublishedNoteSummary } from "./types";

/** 只包含展示需要的数据库字段，meta 的内容始终按 unknown 处理。 */
export type PublishedRecord = Pick<
  NoteEntity,
  | "parentId"
  | "title"
  | "content"
  | "tags"
  | "cover"
  | "author"
  | "date"
  | "createdAt"
  | "updatedAt"
> & { _id: Types.ObjectId; meta?: unknown };

/**
 * 只提取显式声明的摘要，阻止任意 meta 进入公开响应。
 * @param meta 笔记保存的元数据。
 * @returns 用户填写的公开摘要，没有时返回空串。
 */
function readExcerpt(meta: unknown): string {
  if (!Array.isArray(meta)) return "";
  const entry: unknown = meta.find(
    (value: unknown) =>
      typeof value === "object" &&
      value !== null &&
      "key" in value &&
      value.key === "excerpt",
  );
  return typeof entry === "object" &&
    entry !== null &&
    "value" in entry &&
    typeof entry.value === "string"
    ? entry.value.trim().slice(0, 240)
    : "";
}

/**
 * 忽略不完整、重复或格式异常的系列属性，不把私有属性或任意对象转成展示文本。
 * @param meta 经过字段投影的笔记属性。
 * @returns 一对有效的公开字段，普通文章没有系列。
 */
export function readPublishedSeries(meta: unknown): { series: string; seriesOrder: number } | undefined {
  if (!Array.isArray(meta)) return;
  const fields = new Map<string, unknown>();
  const entries: unknown[] = meta;
  for (const entry of entries) {
    if (!entry || typeof entry !== "object" || !("key" in entry)) continue;
    const key = entry.key;
    if (key !== "series" && key !== "seriesOrder") continue;
    if (fields.has(key)) return;
    fields.set(key, "value" in entry ? entry.value : undefined);
  }
  const series = fields.get("series");
  const seriesOrder = fields.get("seriesOrder");
  if (
    typeof series !== "string" || !series || series !== series.trim() ||
    series.length > 80 || /[\r\n]/.test(series)
  ) return;
  if (
    typeof seriesOrder !== "number" || !Number.isInteger(seriesOrder) ||
    seriesOrder < 1 || seriesOrder > 9999
  ) return;
  return { series, seriesOrder };
}

/**
 * 将短 Markdown 片段转为列表纯文本，避免传输整篇正文。
 * @param content 已截断的正文片段。
 * @returns 最多 180 字的可读摘要。
 */
function summarize(content: string): string {
  return content
    .replace(/```[\s\S]*?(?:```|$)/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/[#*_>`~|]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

/**
 * 明确构造白名单，防止模型新增字段后自动泄漏到公开接口。
 * @param item 已经过公开过滤的数据库记录。
 * @param parentTitles 经过相同授权查询的直接父标题。
 * @param excerptMode 详情只返回作者填写的摘要，段落可由下游渲染器提取。
 * @returns 稳定、无内部字段的笔记摘要。
 */
export function presentPublishedNote(
  item: PublishedRecord,
  parentTitles: ReadonlyMap<string, string>,
  excerptMode: "automatic" | "explicit" = "automatic",
): PublishedNoteSummary {
  const createdAt = item.createdAt ?? item.date ?? item._id.getTimestamp();
  return {
    id: String(item._id),
    published: true,
    parentTitle: parentTitles.get(String(item.parentId)) ?? null,
    title: item.title || "未命名笔记",
    ...readPublishedSeries(item.meta),
    excerpt: readExcerpt(item.meta) ||
      (excerptMode === "automatic" ? summarize((item.content || "").slice(0, 800)) : ""),
    tags: [...new Set(item.tags)].filter(Boolean),
    cover: item.cover || "",
    author: item.author || null,
    date: (item.date ?? createdAt).toISOString(),
    updatedAt: (item.updatedAt ?? createdAt).toISOString(),
  };
}
