import type { Note } from "@/api/note";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { getNoteCascadeIds, getTopLevelSelectedNotes } from "@/lib/note/library";

/** 发请求只需子树根节点，确认文案和选择清理则要覆盖所有后代。 */
export interface NoteActionScope {
  roots: Note[];
  affectedIds: ReadonlySet<string>;
  description: string;
}

/**
 * 让移入回收站、永久删除的确认文案与实际提交范围一致。
 * @param targets 单行或批量操作指定的笔记。
 * @param notes 未经过滤的完整目录或回收站。
 * @param visibleIds 当前可见行，独立选择模式没有对应的目录范围。
 * @returns 去重的请求目标、实际受影响的笔记与确认文案。
 */
export function getNoteActionScope(
  targets: Note[],
  notes: Note[],
  visibleIds?: string[],
): NoteActionScope {
  const roots = getTopLevelSelectedNotes(targets, notes);
  const rootIds = roots.map((note) => note._id);
  const affectedIds = new Set(getNoteCascadeIds(rootIds, notes));
  const visible = new Set(visibleIds);
  const hiddenCount = visibleIds ? [...affectedIds].filter((id) => !visible.has(id)).length : 0;

  const subject =
    affectedIds.size === 1
      ? `「${normalizeNoteTitle(roots[0].title)}」`
      : `${affectedIds.size} 篇笔记`;
  const description = hiddenCount > 0 ? `${subject}（含 ${hiddenCount} 篇未显示）` : subject;
  return { roots, affectedIds, description };
}
