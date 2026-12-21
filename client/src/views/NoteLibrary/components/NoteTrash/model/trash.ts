import type { Note } from "@/api/note";
import type { NoteSource } from "@shared/contracts/note";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { getNoteListStatusLabel, getNotePathLabel } from "@/lib/note/library";
import dayjs from "dayjs";

/** 可按笔记创建来源过滤回收站。 */
export type TrashSourceFilter = "all" | NoteSource;

/** 过滤前确定层级与父笔记状态，避免在搜索结果中误判可以单独恢复。 */
export type TrashNoteRow = {
  depth: number;
  note: Note;
  parentInTrash: boolean;
  pathLabel: string;
};

type TrashRowsOptions = {
  filterText: string;
  notes: Note[];
  sourceFilter: TrashSourceFilter;
};

/** 缺失或异常时间排在最后。 */
const getDeletedTime = (note: Note): number => {
  const timestamp = note.deletedAt ? new Date(note.deletedAt).getTime() : 0;
  return Number.isFinite(timestamp) ? timestamp : 0;
};

/** 同一级别最近删除的笔记排在前面。 */
const sortByDeletedTime = (notes: Note[]): Note[] =>
  [...notes].sort((first, second) => getDeletedTime(second) - getDeletedTime(first));

/** 先排子树，最后补入异常层级中未能从根遍历到的记录。 */
const flattenTrashTree = (notes: Note[]): TrashNoteRow[] => {
  const noteById = new Map(notes.map((note) => [note._id, note]));
  const childrenByParentId = new Map<string, Note[]>();
  const roots: Note[] = [];

  notes.forEach((note) => {
    if (note.parentId && noteById.has(note.parentId)) {
      const siblings = childrenByParentId.get(note.parentId) ?? [];
      siblings.push(note);
      childrenByParentId.set(note.parentId, siblings);
    } else {
      roots.push(note);
    }
  });

  const rows: TrashNoteRow[] = [];
  const visitedIds = new Set<string>();
  /** 每条笔记只输出一次，父项紧邻其子树。 */
  const append = (items: Note[], depth: number): void => {
    sortByDeletedTime(items).forEach((note) => {
      if (visitedIds.has(note._id)) return;
      visitedIds.add(note._id);
      rows.push({
        depth,
        note,
        parentInTrash: Boolean(note.parentId && noteById.has(note.parentId)),
        pathLabel: getNotePathLabel(note._id, noteById),
      });
      append(childrenByParentId.get(note._id) ?? [], depth + 1);
    });
  };

  append(roots, 0);
  append(
    notes.filter((note) => !visitedIds.has(note._id)),
    0,
  );
  return rows;
};

/**
 * 先建立完整回收站层级，再匹配标题和来源。
 * @param options 回收站全部笔记、关键词和来源条件。
 * @returns 可见行及其真实的父级约束。
 */
export const getTrashRows = ({
  filterText,
  notes,
  sourceFilter,
}: TrashRowsOptions): TrashNoteRow[] => {
  const keyword = filterText.trim().toLocaleLowerCase();

  return flattenTrashTree(notes).filter(({ note }) => {
    if (sourceFilter !== "all" && note.source !== sourceFilter) return false;
    return !keyword || normalizeNoteTitle(note.title).toLocaleLowerCase().includes(keyword);
  });
};

/**
 * 随父级删除的子笔记不能单独恢复。
 * @param notes 去除所选后代后的请求目标。
 * @param allTrashNotes 未筛选的回收站列表。
 * @returns 是否允许一次性恢复所有目标。
 */
export const canRestoreTrashNotes = (notes: Note[], allTrashNotes: Note[]): boolean => {
  const trashIds = new Set(allTrashNotes.map((note) => note._id));
  return notes.every((note) => !note.parentId || !trashIds.has(note.parentId));
};

/**
 * 回收站用同一段文字展示来源和可选的笔记状态。
 * @param note 已删除的笔记。
 * @returns 常规笔记只显示来源，其他笔记追加状态名称。
 */
export function formatTrashSource(note: Note): string {
  const source = note.source === "agent" ? "Agent" : "我的笔记";
  const statusLabel = getNoteListStatusLabel(note.status);
  return statusLabel ? `${source} · ${statusLabel}` : source;
}

/**
 * 为时间提示保留完整日期与分钟。
 * @param value 服务端删除时间。
 * @returns 可阅读的本地时间或缺省提示。
 */
export const formatDeletedTime = (value?: string | null): string => {
  if (!value) return "未知时间";
  const deletedAt = dayjs(value);
  return deletedAt.isValid() ? deletedAt.format("YYYY-MM-DD HH:mm") : "未知时间";
};

/**
 * 用自然日区分今天和昨天，跨年补全年份，异常时间沿用原有兜底。
 * @param value 服务端删除时间。
 * @returns 适合面板第二行的本地删除时间。
 */
export function formatTrashDate(value?: string | null): string {
  if (!value) return "未知时间";
  const date = dayjs(value);
  if (!date.isValid()) return "未知时间";
  const today = dayjs();
  if (date.isSame(today, "day")) return date.format("今天 HH:mm");
  if (date.isSame(today.subtract(1, "day"), "day")) return date.format("昨天 HH:mm");
  return date.format(date.isSame(today, "year") ? "M月D日 HH:mm" : "YYYY年M月D日 HH:mm");
}
