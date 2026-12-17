import type { Note } from "@/api/note";

/** 回收目标优先于重叠的目录落点。 */
export const TRASH_DROP_ID = "note-dnd:trash";
/** 目录标题区域接受移回根目录操作。 */
export const ROOT_HEADER_DROP_ID = "note-dnd:root-header";
/** 树底部的根级落点需与标题区域分别注册。 */
export const ROOT_FOOTER_DROP_ID = "note-dnd:root-footer";

/**
 * 将拖动源和同一笔记的投放区域区分开。
 * @param noteId 被拖动的笔记标识。
 * @returns 拖动源的注册标识。
 */
export const noteDragId = (noteId: string): string => `note-dnd:drag:${noteId}`;
/**
 * 为接收子笔记的目录行生成独立标识。
 * @param noteId 接收拖动的目标笔记。
 * @returns 目录落点的注册标识。
 */
export const noteDropId = (noteId: string): string => `note-dnd:note:${noteId}`;

/** 侧栏拖动源，带上当前笔记以便预览和计算禁止落点。 */
export type NoteDragData = { type: "note"; note: Note };
/** 目录落点区分目标笔记、根目录与回收站。 */
export type NoteDropData = { type: "note"; note: Note } | { type: "root" } | { type: "trash" };

/** 一次拖动共享的来源笔记和不可移入的节点集合。 */
export type NoteDndState = {
  activeNote: Note | null;
  blockedIds: Set<string>;
};

/** 拖动开始前及结束后的空状态，不保留上次的禁止落点。 */
export const IDLE_NOTE_DND_STATE: NoteDndState = {
  activeNote: null,
  blockedIds: new Set<string>(),
};
