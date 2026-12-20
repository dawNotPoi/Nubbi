import type { Note } from "@/api/note";
import { getNoteCascadeIds } from "@/lib/note/library";
import { useCallback, useMemo, useState } from "react";
import {
  changeNoteSelection,
  getNoteSelection,
  type NoteSelectionSnapshot,
} from "../model/noteSelection";

/** 目录按子树选择，原独立回收站按单行选择。 */
export type NoteSelectionMode = "subtree" | "individual";

/** 全选以当前结果为边界，提交以所有有效勾选为边界。 */
export interface NoteSelection extends NoteSelectionSnapshot {
  hiddenCount: number;
  allVisibleSelected: boolean;
  partiallyVisibleSelected: boolean;
  toggleSelected: (checked: boolean, noteId: string) => void;
  /** 最近笔记与目录共用选择，但各自只以当前显示的行作为全选起点。 */
  toggleRange: (checked: boolean, ids: string[]) => void;
  toggleAllVisible: (checked: boolean) => void;
  removeFromSelection: (affectedIds: ReadonlySet<string>) => void;
  clearSelection: () => void;
}

/**
 * 目录和回收站分别持有选择。折叠和筛选只改变可见范围。
 * @param notes 当前数据源的完整笔记。
 * @param visibleIds 视图中展开并匹配的笔记。
 * @param mode 父笔记是否带选整棵子树。
 * @returns 行勾选、全选、隐藏数量和操作完成后的清理方法。
 */
export function useNoteSelection(
  notes: Note[],
  visibleIds: string[],
  mode: NoteSelectionMode,
): NoteSelection {
  const [requestedIds, setRequestedIds] = useState<ReadonlySet<string>>(() => new Set());
  const parents = useMemo(() => {
    if (mode === "individual") return null;
    return new Map(notes.map((note) => [note._id, note.parentId ?? null]));
  }, [mode, notes]);
  const selectableIds = useMemo(
    () => (mode === "subtree" ? getNoteCascadeIds(visibleIds, notes) : visibleIds),
    [mode, notes, visibleIds],
  );

  const selection = useMemo(
    () => getNoteSelection(requestedIds, notes, parents),
    [requestedIds, notes, parents],
  );
  const { selectedIds } = selection;
  // 数据源移出笔记时同步丢弃旧 ID，防止同一笔记恢复后被自动勾选。
  if (selectedIds.size < requestedIds.size) setRequestedIds(selectedIds);

  const visibleCount = visibleIds.filter((id) => selectedIds.has(id)).length;
  const coveredCount = selectableIds.filter((id) => selectedIds.has(id)).length;

  /** 行勾选和全选共用同一套增减规则。 */
  const toggle = (checked: boolean, affected: string[]): void => {
    setRequestedIds((current) => changeNoteSelection(current, affected, checked, parents));
  };

  /**
   * 一次展开整组目标，避免按行重复遍历完整目录。
   * @param checked 是否选中。
   * @param ids 当前视图内的目标行。
   * @returns 无返回值。
   */
  const toggleRange = (checked: boolean, ids: string[]): void => {
    toggle(checked, mode === "subtree" ? getNoteCascadeIds(ids, notes) : ids);
  };

  /** 移动、回收或恢复成功后只移除本次完成的笔记。 */
  const removeFromSelection = (affectedIds: ReadonlySet<string>): void => {
    setRequestedIds((current) => new Set([...current].filter((id) => !affectedIds.has(id))));
  };
  /** 供取消按钮和快捷键共用，避免频繁重绑文档监听器。 */
  const clearSelection = useCallback((): void => setRequestedIds(new Set()), []);

  return {
    ...selection,
    allVisibleSelected: selectableIds.length > 0 && coveredCount === selectableIds.length,
    partiallyVisibleSelected: coveredCount > 0 && coveredCount < selectableIds.length,
    hiddenCount: selectedIds.size - visibleCount,
    toggleSelected: (checked, id) => toggleRange(checked, [id]),
    toggleRange,
    toggleAllVisible: (checked) => toggle(checked, selectableIds),
    removeFromSelection,
    clearSelection,
  };
}
