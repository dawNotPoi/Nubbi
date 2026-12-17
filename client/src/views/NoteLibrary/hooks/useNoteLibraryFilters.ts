import type { Note } from "@/api/note";
import { getAvailableLibraryTags, type NoteLibraryFilters } from "@/lib/note/library";
import { useMemo, useState } from "react";

/** 面板重置不清空搜索词，也不更改排列顺序。 */
const EMPTY_OPTIONS: Pick<NoteLibraryFilters, "publishedFilter" | "statusFilter" | "tagsFilter"> = {
  publishedFilter: "all",
  statusFilter: "all",
  tagsFilter: [],
};

/** 查询值和工具栏动作，目录计算只依赖 values。 */
export interface NoteLibraryFilterState {
  values: NoteLibraryFilters;
  availableTags: ReturnType<typeof getAvailableLibraryTags>;
  activeCount: number;
  hasFilters: boolean;
  update: (patch: Partial<NoteLibraryFilters>) => void;
  toggleTag: (tag: string) => void;
  removeTags: (names: string[]) => void;
  resetOptions: () => void;
  clearFilters: () => void;
}

/**
 * 管理搜索、排序和筛选。统计面板条件时排除搜索词和排序方式。
 * @param notes 用于提取所有可选标签的完整目录。
 * @returns 工具栏和目录共用的筛选状态与操作。
 */
export function useNoteLibraryFilters(notes: Note[]): NoteLibraryFilterState {
  const [values, setValues] = useState<NoteLibraryFilters>({
    ...EMPTY_OPTIONS,
    filterText: "",
    sortMode: "updated-desc",
  });
  const availableTags = useMemo(() => getAvailableLibraryTags(notes), [notes]);
  const activeCount =
    Number(values.statusFilter !== "all") +
    Number(values.publishedFilter !== "all") +
    values.tagsFilter.length;

  /** 合并同一轮的多次更新，标签管理和筛选面板都能只修改自己的字段。 */
  const update = (patch: Partial<NoteLibraryFilters>): void => {
    setValues((current) => ({ ...current, ...patch }));
  };

  /** 标签删除后同步撤销对应的筛选条件。 */
  const removeTags = (names: string[]): void => {
    setValues((current) => ({
      ...current,
      tagsFilter: current.tagsFilter.filter((tag) => !names.includes(tag)),
    }));
  };

  /** 工具栏和面板共用标签切换，选中顺序与点击顺序一致。 */
  const toggleTag = (tag: string): void => {
    if (values.tagsFilter.includes(tag)) removeTags([tag]);
    else update({ tagsFilter: [...values.tagsFilter, tag] });
  };

  return {
    values,
    availableTags,
    activeCount,
    hasFilters: activeCount > 0 || Boolean(values.filterText.trim()),
    update,
    toggleTag,
    removeTags,
    resetOptions: () => update(EMPTY_OPTIONS),
    clearFilters: () => update({ ...EMPTY_OPTIONS, filterText: "" }),
  };
}
