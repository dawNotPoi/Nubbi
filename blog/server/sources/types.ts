import type { Filters, Post, PostPage, PostSummary } from "../../src/contracts";

/** 供站点地图使用的轻量文章索引。 */
export interface ArticleIndex {
  items: Pick<PostSummary, "id" | "updatedAt">[];
  total: number;
}

/** 不同文章来源对阅读端提供同一组只读操作，三者共享相同的可见范围。 */
export interface ArticleSource {
  list: (filters: Filters) => Promise<PostPage>;
  get: (id: string) => Promise<Post | null>;
  index: (offset: number, limit: number) => Promise<ArticleIndex>;
}
