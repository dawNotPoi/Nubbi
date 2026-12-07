import type { NoteStatus } from "@/api/note";
import type { NoteLibrarySortMode } from "@/lib/note/library";

export const STATUS_LABELS: Record<NoteStatus, string> = {
  inbox: "收件箱",
  active: "进行中",
  archived: "已归档",
};

export const SORT_OPTIONS = [
  { value: "updated-desc", label: "最近修改" },
  { value: "updated-asc", label: "最早修改" },
  { value: "name-asc", label: "名称 A–Z" },
  { value: "name-desc", label: "名称 Z–A" },
] as const satisfies ReadonlyArray<{ value: NoteLibrarySortMode; label: string }>;

export const STATUS_OPTIONS = [
  { value: "all", label: "全部状态" },
  { value: "inbox", label: STATUS_LABELS.inbox },
  { value: "active", label: STATUS_LABELS.active },
  { value: "archived", label: STATUS_LABELS.archived },
] as const;

export const PUBLISHED_OPTIONS = [
  { value: "all", label: "全部发布状态" },
  { value: "published", label: "已发布" },
  { value: "unpublished", label: "未发布" },
] as const;
