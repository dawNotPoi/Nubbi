import type { Filters } from "./contracts";

/** 限制与主服务分页契约一致。 */
export const MAX_PAGE = 10_001;

/**
 * 规范可分享的筛选条件，每个字段只取首个值。
 * @param query 读者打开的地址参数。
 * @returns 与后端契约匹配的列表参数。
 */
export function parseFilters(query: URLSearchParams): Filters {
  const page = Number(query.get("page"));
  const order = query.get("order");
  return {
    page: Number.isSafeInteger(page) && page > 0 ? Math.min(page, MAX_PAGE) : 1,
    q: (query.get("q") ?? "").trim().slice(0, 100),
    tag: (query.get("tag") ?? "").trim().slice(0, 50),
    order: order === "oldest" || order === "updated" ? order : "newest",
  };
}

/**
 * 生成规范站内地址，筛选变化时调用方传入第一页。
 * @param filters 需要保留的条件。
 * @returns 文集链接。
 */
export function archiveHref(filters: Partial<Filters> = {}): string {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.tag) query.set("tag", filters.tag);
  if (filters.order && filters.order !== "newest") query.set("order", filters.order);
  if (filters.page && filters.page > 1) query.set("page", String(filters.page));
  return query.size ? `/blog?${query}` : "/blog";
}

/**
 * 传递文集筛选状态，不接受跳转网址。
 * @param id 已公开的文章标识。
 * @param filters 来源文集条件，首页不传。
 * @returns 本站阅读地址。
 */
export function postHref(id: string, filters?: Partial<Filters>): string {
  const origin = filters ? archiveHref(filters).slice("/blog".length) : "?from=/";
  return `/blog/${encodeURIComponent(id)}${origin}`;
}
