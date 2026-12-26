import { z } from "zod";
import { PAGE_SIZE, type Filters, type Post, type PostPage, type PostSummary } from "../../src/contracts";
import { summarizeMarkdown } from "../markdown";
import type { ArticleIndex, ArticleSource } from "./types";

const NOTE_ID = /^[a-f\d]{24}$/i;
const responseSchema = z.object({ code: z.literal(1), data: z.unknown() });
const missingSchema = z.object({ code: z.literal(0), errorCode: z.literal("PUBLISHED_NOTE_NOT_FOUND") });

// 单篇、列表和轻量索引都必须显式证明公开。额外的内部字段不会进入站点快照。
const publishedSchema = z.object({
  id: z.string().regex(NOTE_ID),
  published: z.literal(true),
  deletedAt: z.null().optional(),
  password: z.union([z.null(), z.literal("")]).optional(),
});
const visibleSchema = publishedSchema.extend({ updatedAt: z.iso.datetime() });
const orderSchema = z.int().min(1).max(9999);
const memberSchema = publishedSchema.extend({ title: z.string(), seriesOrder: orderSchema });
const summarySchema = visibleSchema.extend({
  title: z.string(),
  parentTitle: z.string().nullable(),
  tags: z.array(z.string()),
  cover: z.string(),
  author: z.string().nullable(),
  excerpt: z.string(),
  date: z.iso.datetime(),
  series: z.string().trim().min(1).max(80).regex(/^[^\r\n]+$/).optional().catch(undefined),
  seriesOrder: orderSchema.optional().catch(undefined),
});
const detailSchema = summarySchema.extend({
  content: z.string(),
  seriesItems: z.array(memberSchema).optional().catch(undefined),
});
const pageSchema = z.object({
  items: z.array(summarySchema).max(PAGE_SIZE),
  total: z.int().nonnegative(),
  limit: z.literal(PAGE_SIZE),
  offset: z.int().nonnegative(),
});
const indexSchema = z.object({
  items: z.array(visibleSchema).max(1_000),
  total: z.int().nonnegative(),
  limit: z.int().positive(),
  offset: z.int().nonnegative(),
});

/**
 * 不透传上游校验错误，避免日志携带笔记内容或凭证。
 * @param schema 当前响应的允许字段。
 * @param value 待校验的数据。
 * @returns 通过校验的字段集合。
 */
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new Error("公开笔记响应格式不正确。");
  return result.data;
}

/**
 * 根与必备标签只能从博客进程配置读取，站内搜索条件不能覆盖它们。
 * @param path 已校验的笔记标识、索引路径或空路径。
 * @param query 由适配器构造的公开检索参数。
 * @returns 经过上游鉴权的数据，明确缺失的文章返回 null。
 */
async function request(path: string, query: Record<string, string> = {}): Promise<unknown> {
  const key = process.env.NUBBI_API_KEY?.trim();
  const base = process.env.NUBBI_API_URL?.trim() || "http://127.0.0.1:4000";
  const root = process.env.NUBBI_ROOT_NOTE_ID?.trim();
  const tag = process.env.NUBBI_TAG?.trim();
  const url = URL.parse(base);
  if (!key || !url || !["https:", "http:"].includes(url.protocol) ||
      url.search || url.hash || url.username || url.password || (root && !NOTE_ID.test(root))) {
    throw new Error("请核对公开笔记来源配置。");
  }
  url.pathname = url.pathname.replace(/\/+$/, "") + "/open/notes" + path;
  const params = new URLSearchParams(query);
  if (root) params.set("rootNoteId", root);
  if (tag) params.set("requiredTag", tag);
  url.search = params.toString();

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json", "X-API-Key": key },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
    });
    if (response.status === 404 && missingSchema.safeParse(await response.json()).success) return null;
    if (!response.ok) throw new Error();
    return parse(responseSchema, await response.json()).data;
  } catch {
    throw new Error("公开笔记服务暂时不可用。");
  }
}

/** 仅使用已公开的父标题作为文章分类，不向读者发送笔记树或授权根。 */
function summary(note: z.infer<typeof summarySchema>): PostSummary {
  const { id, title, tags, cover, author, excerpt, date, updatedAt, parentTitle } = note;
  const requiredTag = process.env.NUBBI_TAG?.trim();
  if (requiredTag && !tags.includes(requiredTag)) throw new Error("文章不在指定标签范围。");
  const { series, seriesOrder } = note;
  return {
    id, title, tags, cover, author, excerpt, date, updatedAt, category: parentTitle?.trim() || null,
    ...(series && seriesOrder && { series, seriesOrder }),
  };
}

/** 可见性、站点标签与访客筛选必须先于分页生效。 */
async function list(filters: Filters): Promise<PostPage> {
  const offset = (filters.page - 1) * PAGE_SIZE;
  const result = await request("", {
    limit: String(PAGE_SIZE),
    offset: String(offset),
    q: filters.q,
    tag: filters.tag,
    order: filters.order,
  });
  const page = parse(pageSchema, result);
  if (page.offset !== offset || page.items.length !== Math.min(PAGE_SIZE, Math.max(0, page.total - offset))) {
    throw new Error("文章分页信息不一致。");
  }
  return { items: page.items.map(summary), total: page.total };
}

/** 直达链接重新核对文章归属和可见性，不使用旧列表的内容。 */
async function get(id: string): Promise<Post | null> {
  if (!NOTE_ID.test(id)) return null;
  const record = await request(`/${id}`);
  if (record === null) return null;
  const note = parse(detailSchema, record);
  if (note.id.toLowerCase() !== id.toLowerCase()) throw new Error("文章标识不匹配。");
  const post = summary(note);
  const members = note.seriesItems ?? [];
  // 详情和成员查询之间可能发生撤回或调序。缺失当前篇时不猜测其位置。
  const valid = post.series && members.some(item => item.id === post.id && item.seriesOrder === post.seriesOrder)
    && new Set(members.map(item => item.id)).size === members.length;
  const seriesItems = valid ? members
    .map(({ id, title, seriesOrder }) => ({ id, title, seriesOrder }))
    .sort((a, b) => a.seriesOrder - b.seriesOrder || a.id.localeCompare(b.id)) : undefined;
  return { ...post, seriesItems, content: note.content, excerpt: post.excerpt || summarizeMarkdown(note.content) };
}

/** 地图只保留通过公开校验的标识和更新时间。 */
async function index(offset: number, limit: number): Promise<ArticleIndex> {
  const result = await request("/index", { offset: String(offset), limit: String(limit) });
  const page = parse(indexSchema, result);
  if (page.offset !== offset || page.limit !== limit) throw new Error("文章索引分页不一致。");
  return { items: page.items.map(({ id, updatedAt }) => ({ id, updatedAt })), total: page.total };
}

/** Nubbi 是公开文章的一种来源，站点的页面、链接与 SEO 均由博客维护。 */
export const nubbiSource: ArticleSource = { list, get, index };
