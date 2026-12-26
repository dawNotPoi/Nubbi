import type { PaginationInput } from "@/common/pagination";
import type { PublicationScopeInput } from "@/services/note/publication-scope";

/** 轻量索引只包含稳定标识、更新时间和已公开标记。 */
export type PublishedNoteIndexEntry = { id: string; updatedAt: string; published: true };

/** 只读摘要不包含账号、父标识、密码或内部元数据。 */
export type PublishedNoteSummary = PublishedNoteIndexEntry & {
  parentTitle: string | null;
  title: string;
  excerpt: string;
  tags: string[];
  cover: string;
  author: string | null;
  date: string;
  series?: string;
  seriesOrder?: number;
};

/** 同一授权范围内的系列导航只需要公开标题、标识和作者填写的位置。 */
export interface PublishedSeriesItem {
  id: string;
  published: true;
  title: string;
  seriesOrder: number;
}

/** 已经过公开条件检查的笔记正文。 */
export type PublishedNote = PublishedNoteSummary & {
  content: string;
  seriesItems?: PublishedSeriesItem[];
};

/** 轻量索引与摘要列表共用的授权校验和分页参数。 */
export type PublishedNotePageInput = PaginationInput & PublicationScopeInput;

/** 已校验的公开笔记列表筛选和排序。 */
export type PublishedNoteListInput = PublishedNotePageInput & {
  q: string;
  tag: string;
  order: "newest" | "oldest" | "updated";
};
