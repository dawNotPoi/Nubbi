import { STATUS_LABELS, type NoteLibrarySortMode } from "@/lib/note/library";

/** 同级笔记支持的排序口径。 */
export const SORT_OPTIONS = [
  { value: "updated-desc", label: "最近修改" },
  { value: "updated-asc", label: "最早修改" },
  { value: "name-asc", label: "名称 A–Z" },
  { value: "name-desc", label: "名称 Z–A" },
] as const satisfies ReadonlyArray<{ value: NoteLibrarySortMode; label: string }>;

/** 全部状态表示不限定笔记进度。 */
export const STATUS_OPTIONS = [
  { value: "all", label: "全部状态" },
  { value: "inbox", label: STATUS_LABELS.inbox },
  { value: "active", label: STATUS_LABELS.active },
  { value: "archived", label: STATUS_LABELS.archived },
] as const;

/** 发布状态与笔记进度可组合筛选。 */
export const PUBLISHED_OPTIONS = [
  { value: "all", label: "全部发布状态" },
  { value: "published", label: "已发布" },
  { value: "unpublished", label: "未发布" },
] as const;
