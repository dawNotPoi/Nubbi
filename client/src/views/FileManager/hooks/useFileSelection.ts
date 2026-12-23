import type { FileListItem } from "@shared/contracts/file";
import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import type { FileSelectModifiers } from "../model/file";

/** 视图可以选择可见项目，写操作只在内部协调已移除的 ID。 */
export interface FileSelection {
  selectedIds: string[];
  selectedItems: FileListItem[];
  clearSelection: () => void;
  select: (id: string, modifiers?: FileSelectModifiers) => void;
  toggle: (id: string, checked: boolean) => void;
  toggleAll: (checked: boolean) => void;
}

interface FileSelectionState extends FileSelection {
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
}

/**
 * 选择、范围锚点和页面数据保持一致，重排或过滤后不操作已不可见的记录。
 * @param items 当前页可见项目。
 * @param scope 目录、页码和查询条件组成的选择范围。
 * @returns 当前选择和共享的选择操作。
 */
export function useFileSelection(items: FileListItem[], scope: string): FileSelectionState {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [anchorId, setAnchorId] = useState<string | null>(null);
  const [previousScope, setPreviousScope] = useState(scope);
  const selectedItems = useMemo(() => {
    const selected = new Set(selectedIds);
    return items.filter((item) => selected.has(item._id));
  }, [items, selectedIds]);

  /** 同步清理锚点，避免下一次范围选择从已取消的行开始。 */
  const clearSelection = (): void => {
    setSelectedIds([]);
    setAnchorId(null);
  };

  if (previousScope !== scope) {
    setPreviousScope(scope);
    clearSelection();
  } else if (selectedItems.length !== selectedIds.length) {
    setSelectedIds(selectedItems.map((item) => item._id));
    if (!selectedItems.length) setAnchorId(null);
  }

  /** 单独切换复选框时也更新范围选择的起点。 */
  const toggle = (id: string, checked: boolean): void => {
    setAnchorId(id);
    setSelectedIds((current) =>
      checked ? Array.from(new Set([...current, id])) : current.filter((item) => item !== id),
    );
  };

  /** 全选只覆盖当前页，翻页和更改筛选时重新开始。 */
  const toggleAll = (checked: boolean): void => {
    setAnchorId(null);
    setSelectedIds(checked ? items.map((item) => item._id) : []);
  };

  /** 点选和键盘导航复用同一范围算法。 */
  const select = (id: string, modifiers: FileSelectModifiers = {}): void => {
    const index = items.findIndex((item) => item._id === id);
    if (index < 0) return;
    const anchor = items.findIndex((item) => item._id === anchorId);
    if (modifiers.shiftKey && anchor >= 0) {
      const range = items
        .slice(Math.min(anchor, index), Math.max(anchor, index) + 1)
        .map((item) => item._id);
      setSelectedIds((current) =>
        modifiers.toggleKey ? Array.from(new Set([...current, ...range])) : range,
      );
    } else if (modifiers.toggleKey) {
      toggle(id, !selectedIds.includes(id));
    } else {
      setSelectedIds([id]);
      setAnchorId(id);
    }
  };

  return { clearSelection, select, selectedIds, selectedItems, setSelectedIds, toggle, toggleAll };
}
