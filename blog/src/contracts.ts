/** 主站和本地文集共用的分页大小。 */
export const PAGE_SIZE = 10;

/** 仅允许这组展示字段从笔记进入列表。 */
export interface PostSummary {
  id: string;
  title: string;
  category: string | null;
  excerpt: string;
  tags: string[];
  cover: string;
  author: string | null;
  date: string;
  updatedAt: string;
  series?: string;
  seriesOrder?: number;
}

/** 经公开范围过滤、按作者指定顺序排列的系列成员。 */
export type SeriesItem = Pick<PostSummary, "id" | "title"> & { seriesOrder: number };

/** 系列目录仅随详情返回，列表和首页无需携带其他文章。 */
export type ReaderPost = PostSummary & { seriesItems?: SeriesItem[] };

/** 仅在渲染阶段使用正文原文。 */
export type Post = ReaderPost & { content: string };

/** 搜索提示只需要公开标识、标题和日期。 */
export type SearchMatch = Pick<PostSummary, "id" | "title" | "date">;

/** 满足当前筛选条件的文章分页。 */
export interface PostPage {
  items: PostSummary[];
  total: number;
}

/** URL 中的列表筛选状态。 */
export interface Filters {
  page: number;
  q: string;
  tag: string;
  order: "newest" | "oldest" | "updated";
}

/** 正文锚点和阅读目录共用的标题。 */
export interface Heading {
  id: string;
  text: string;
  level: number;
}

/** 已通过权限校验的页面数据，不包含环境变量与原始笔记。 */
export type Page =
  | { kind: "home"; items: PostSummary[]; profile: string }
  | { kind: "archive"; posts: PostPage; filters: Filters }
  | { kind: "reader"; post: ReaderPost; html: string; headings: Heading[]; back: string }
  | { kind: "missing" | "unavailable" };

/** 两端渲染时接收相同的页面快照。 */
export interface Site {
  name: string;
  description: string;
  year: number;
  page: Page;
}
