import type { Note } from "@/api/note";

/** 每篇笔记到父级的映射，根笔记的父级为 null。 */
type ParentIndex = ReadonlyMap<string, string | null>;

/** 已选笔记参与操作，半选仅用于提示祖先下还有已选项。 */
export interface NoteSelectionSnapshot {
  selectedIds: ReadonlySet<string>;
  selectedNotes: Note[];
  partialIds: ReadonlySet<string>;
}

/**
 * 多个目标共享同一条祖先路径时，只需走到第一个已访问的节点。
 * @param ids 需要追溯的笔记。
 * @param parents 当前数据源的父级索引。
 * @returns 当前数据源中仍存在的祖先。
 */
function collectAncestors(ids: Iterable<string>, parents: ParentIndex): Set<string> {
  const ancestors = new Set<string>();
  for (const id of ids) {
    let parent = parents.get(id);
    while (parent && parents.has(parent) && !ancestors.has(parent)) {
      ancestors.add(parent);
      parent = parents.get(parent);
    }
  }
  return ancestors;
}

/**
 * 取消子级时同时取消其祖先，防止下一次操作通过祖先把它重新带入。
 * @param current 变更前的勾选。
 * @param affected 当前行或可见范围已展开的所有目标。
 * @param checked 勾选或取消。
 * @param parents 按单行选择时传空。
 * @returns 更新后的勾选，其他筛选条件下的选择仍然保留。
 */
export function changeNoteSelection(
  current: ReadonlySet<string>,
  affected: string[],
  checked: boolean,
  parents: ParentIndex | null,
): Set<string> {
  const next = new Set(current);
  if (checked) {
    for (const id of affected) next.add(id);
    return next;
  }

  for (const id of affected) next.delete(id);
  if (parents) {
    for (const id of collectAncestors(affected, parents)) next.delete(id);
  }
  return next;
}

/**
 * 刷新可能移除笔记，也可能把新子项移到已选父级下。保留有效勾选，不扩大操作范围。
 * @param current 上一次勾选记录。
 * @param notes 未经折叠或筛选的完整笔记。
 * @param parents 当前层级关系，按单行选择时传空。
 * @returns 可提交的选择，以及只需显示半选提示的祖先。
 */
export function getNoteSelection(
  current: ReadonlySet<string>,
  notes: Note[],
  parents: ParentIndex | null,
): NoteSelectionSnapshot {
  if (!current.size) {
    return { selectedIds: current, selectedNotes: [], partialIds: new Set() };
  }
  const selectedIds = new Set(current);
  if (parents) {
    const unselectedChildren: string[] = [];
    for (const [id, parent] of parents) {
      if (parent && current.has(parent) && !current.has(id)) unselectedChildren.push(id);
    }
    for (const id of collectAncestors(unselectedChildren, parents)) selectedIds.delete(id);
  }

  const selectedNotes = notes.filter((note) => selectedIds.has(note._id));
  const existingIds = new Set(selectedNotes.map((note) => note._id));
  const partialIds = parents ? collectAncestors(existingIds, parents) : new Set<string>();
  for (const id of existingIds) partialIds.delete(id);

  return { selectedIds: existingIds, selectedNotes, partialIds };
}
