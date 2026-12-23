import type { Note, SearchNote } from "@/api/note";

/** 标题为空时用于展示的笔记名称，不写回正文。 */
export const DEFAULT_NOTE_TITLE = "未命名文档";

/**
 * 与根目录和子目录接口一致，按创建时间和 ID 倒序排列同级笔记。
 * @param notes 当前目录的缓存列表。
 * @returns 排序后的新数组，保留原缓存供其他读取方使用。
 */
export function sortNoteTreeSiblings(notes: Note[]): Note[] {
  return [...notes].sort((first, second) => {
    const firstTime = Date.parse(first.createdAt ?? "") || 0;
    const secondTime = Date.parse(second.createdAt ?? "") || 0;
    return secondTime - firstTime || second._id.localeCompare(first._id);
  });
}

/**
 * 去掉首尾空白，为未命名的笔记提供显示标题。
 * @param title 笔记原始标题。
 * @returns 可在目录中直接展示的非空标题。
 */
export const normalizeNoteTitle = (title?: string): string => {
  const value = title?.trim();
  return value || DEFAULT_NOTE_TITLE;
};

/**
 * 优先使用最近修改时间，缺失时使用创建时间。
 * @param note 参与时间排序的笔记。
 * @returns 毫秒时间戳，时间不可用时为零。
 */
export const getNoteTime = (note: Note): number => {
  const rawTime = note.updatedAt || note.createdAt;
  const time = rawTime ? new Date(rawTime).getTime() : 0;
  return Number.isFinite(time) ? time : 0;
};

/**
 * 用统一的标题回退规则比较两篇笔记。
 * @param first 待比较的第一篇笔记。
 * @param second 待比较的第二篇笔记。
 * @returns 可直接用于数组排序的比较结果。
 */
export const compareNoteTitle = (first: Note, second: Note): number =>
  normalizeNoteTitle(first.title).localeCompare(normalizeNoteTitle(second.title), "zh-Hans-CN", {
    numeric: true,
    sensitivity: "base",
  });

/**
 * 排除移动来源及其后代，防止目录形成循环。
 * @param notes 本次要移动的笔记。
 * @param allNotes 用于查找下级的笔记集合。
 * @returns 不能成为目标父级的笔记标识。
 */
export const collectBlockedMoveTargetIds = (notes: Note[], allNotes: Note[] = []): Set<string> => {
  const blockedIds = new Set<string>();
  const movingIds = new Set(notes.map((note) => note._id));
  const parentByNoteId = new Map(allNotes.map((note) => [note._id, note.parentId ?? null]));

  notes.forEach((note) => blockedIds.add(note._id));
  allNotes.forEach((note) => {
    let parentId = note.parentId ?? null;
    const visitedIds = new Set<string>();

    while (parentId && !visitedIds.has(parentId)) {
      if (movingIds.has(parentId)) {
        blockedIds.add(note._id);
        break;
      }

      visitedIds.add(parentId);
      parentId = parentByNoteId.get(parentId) ?? null;
    }
  });

  return blockedIds;
};

/** 目标选择器可选的笔记类型（普通笔记或搜索结果） */
export type NoteTarget = Note | SearchNote;

/**
 * 构建目标选择器的子节点索引，排除被阻断的笔记并按更新时间排序。
 * @param notes 全部层级笔记。
 * @param blockedIds 不可作为目标的笔记 ID。
 * @returns parentId → 子笔记列表的映射。
 */
export const buildTargetChildrenByParentId = (
  notes: Note[],
  blockedIds: Set<string>,
): Map<string, Note[]> => {
  const childMap = new Map<string, Note[]>();

  notes.forEach((note) => {
    const parentId = note.parentId ?? null;
    if (!parentId || blockedIds.has(note._id)) return;

    const children = childMap.get(parentId) ?? [];
    children.push(note);
    childMap.set(parentId, children);
  });

  childMap.forEach((children) => {
    children.sort((first, second) => getNoteTime(second) - getNoteTime(first));
  });

  return childMap;
};

/**
 * 过滤掉父级已包含在目标列表中的笔记，只保留最顶层的目标。
 * @param targets 候选目标列表。
 * @param hierarchyNotes 用于向上查找父节点的完整层级。
 * @returns 去重后的顶层目标列表。
 */
export const getTopLevelTargetNotes = (
  targets: NoteTarget[],
  hierarchyNotes: Note[],
): NoteTarget[] => {
  const targetIds = new Set(targets.map((note) => note._id));
  const noteById = new Map(hierarchyNotes.map((note) => [note._id, note]));

  return targets.filter((note) => {
    let parentId = note.parentId ?? null;
    const visitedIds = new Set([note._id]);

    while (parentId) {
      if (targetIds.has(parentId)) return false;
      if (visitedIds.has(parentId)) return true;

      visitedIds.add(parentId);
      parentId = noteById.get(parentId)?.parentId ?? null;
    }

    return true;
  });
};
