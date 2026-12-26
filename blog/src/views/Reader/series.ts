import type { ReaderPost } from "../../contracts";
import { parseFilters, postHref } from "../../navigation";

interface ArticleLink {
  id: string;
  title: string;
  href: string;
  number: string;
}

/** 目录和翻篇共用已经限定来源的阅读地址。 */
export interface SeriesNavigation {
  name: string;
  current: number;
  items: ArticleLink[];
  progress: string;
  prev?: ArticleLink;
  next?: ArticleLink;
}

/**
 * 只保留已核对的首页或文集上下文。顺序可以有间隔，进度只计算当前可读的文章。
 * @param post 已经按显式顺序排列成员的文章。
 * @param back 服务端验证过的返回路径。
 * @returns 系列目录和相邻文章，普通文章不生成导航。
 */
export function seriesNavigation(post: ReaderPost, back: string): SeriesNavigation | null {
  if (!post.series || !post.seriesItems?.length) return null;
  const current = post.seriesItems.findIndex(item => item.id === post.id);
  if (current === -1) return null;
  const filters = back === "/" ? undefined : parseFilters(new URLSearchParams(back.split("?")[1]));
  const items = post.seriesItems.map(({ id, title }, index) => ({
    id, title, href: postHref(id, filters), number: String(index + 1).padStart(2, "0"),
  }));
  return {
    name: post.series, current, items,
    progress: `${items[current].number} / ${String(items.length).padStart(2, "0")}`,
    prev: items[current - 1], next: items[current + 1],
  };
}
