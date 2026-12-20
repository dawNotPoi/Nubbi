import type { Note } from "@/api/note";
import { authClient } from "@/lib/auth/auth-client";
import { getNoteAncestorIds, getNoteLibraryRows } from "@/lib/note/library";
import { allNotesAtom, libraryExpandedNodesAtom, recentNoteAtom } from "@/store/atom/note/noteAtom";
import { useAtom, useAtomValue } from "jotai";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useMarkdownNoteImport } from "./useMarkdownNoteImport";
import { useNoteLibraryActions, type NoteLibraryActions } from "./useNoteLibraryActions";
import { useNoteLibraryFilters, type NoteLibraryFilterState } from "./useNoteLibraryFilters";
import { useNoteMove, type NoteMove } from "./useNoteMove";
import { useNoteSelection, type NoteSelection } from "./useNoteSelection";

/** 目录只操作可见行、展开记录和空态，不持有搜索输入与移动弹层。 */
export interface NoteDirectory extends ReturnType<typeof getNoteLibraryRows> {
  isLoading: boolean;
  isError: boolean;
  refetch: () => Promise<unknown>;
  hasFilters: boolean;
  clearFilters: () => void;
  toggleExpanded: (id: string) => void;
  revealInTree: (id: string) => void;
}

/** 页面只组合各职责的状态，行组件无需依赖整个页面。 */
export interface NoteLibraryController {
  owner: string;
  allNotes: Note[];
  recentNotes: Note[];
  directory: NoteDirectory;
  filters: NoteLibraryFilterState;
  selection: NoteSelection;
  actions: NoteLibraryActions;
  move: NoteMove;
  markdownImport: ReturnType<typeof useMarkdownNoteImport>;
}

/**
 * 根据同一份完整目录生成可见行。勾选和写入仍以完整层级为准。
 * @param isMobile 沿用独立视图原有的回收反馈。
 * @returns 供页面按职责分发的目录、筛选、选择及笔记操作。
 */
export function useNoteLibraryController(isMobile: boolean): NoteLibraryController {
  const { data: session } = authClient.useSession();
  const owner = session?.user.id ?? "";
  const { data: allNotes = [], isLoading, isError, refetch } = useAtomValue(allNotesAtom);
  const { data: recentNotes = [] } = useAtomValue(recentNoteAtom);
  const [expandedIds, setExpandedIds] = useAtom(libraryExpandedNodesAtom);
  const filters = useNoteLibraryFilters(allNotes);
  const { values, clearFilters, hasFilters } = filters;
  const locateId = useRef<string | null>(null);

  const { rows, viewMode } = useMemo(
    () => getNoteLibraryRows({ notes: allNotes, expandedIds, ...values }),
    [allNotes, expandedIds, values],
  );
  const visibleIds = useMemo(() => rows.map(({ note }) => note._id), [rows]);
  const selection = useNoteSelection(allNotes, visibleIds, "subtree");
  const { removeFromSelection } = selection;
  const actions = useNoteLibraryActions({
    notes: allNotes,
    visibleIds,
    owner,
    isMobile,
    refetch,
    removeFromSelection,
  });
  const move = useNoteMove({ notes: allNotes, recentNotes, refetch, removeFromSelection });
  const markdownImport = useMarkdownNoteImport({ owner, refetch });

  /** 收起父级只影响显示，已勾选后代继续参与操作。 */
  const toggleExpanded = (noteId: string): void => {
    setExpandedIds((current) =>
      current.includes(noteId) ? current.filter((id) => id !== noteId) : [...current, noteId],
    );
  };

  // 两端共用标题锚点。等待筛选清除和祖先展开，避免滚到旧的平铺结果。
  useLayoutEffect(() => {
    if (viewMode !== "tree" || !locateId.current) return;
    const target = document.getElementById(`note-title-${locateId.current}`);
    locateId.current = null;
    target?.scrollIntoView({ block: "center" });
    target?.focus({ preventScroll: true });
  }, [rows, viewMode]);

  /** 从搜索或发布筛选结果返回目录时，展开目标全部祖先并保留原有展开记录。 */
  const revealInTree = (noteId: string): void => {
    locateId.current = noteId;
    const ancestors = getNoteAncestorIds(noteId, allNotes);
    setExpandedIds((current) => Array.from(new Set([...current, ...ancestors])));
    clearFilters();
  };

  return {
    owner,
    allNotes,
    recentNotes,
    directory: {
      rows,
      viewMode,
      isLoading,
      isError,
      refetch,
      hasFilters,
      clearFilters,
      toggleExpanded,
      revealInTree,
    },
    filters,
    selection,
    actions,
    move,
    markdownImport,
  };
}
