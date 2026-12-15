import type { Note, NoteStatus } from "@/api/note";
import { collectBlockedMoveTargetIds } from "@/lib/note/hierarchy";
import {
  getNoteAncestorIds,
  getNoteCascadeIds,
  getNoteLibraryRows,
  getAvailableLibraryTags,
  getRecentTargetNotes,
  type NoteLibrarySortMode,
} from "@/lib/note/library";
import {
  allNotesAtom,
  libraryExpandedNodesAtom,
  recentNoteAtom,
} from "@/store/atom/note/noteAtom";
import { authClient } from "@/lib/auth/auth-client";
import { useAtom, useAtomValue } from "jotai";
import { useMemo, useState } from "react";
import { useMarkdownNoteImport } from "./useMarkdownNoteImport";
import { useNoteLibraryActions } from "./useNoteLibraryActions";

export const useNoteLibraryController = () => {
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const owner = user?.id ?? "";
  const {
    data: allNotes = [],
    isError,
    isLoading,
    refetch,
  } = useAtomValue(allNotesAtom);
  const { data: recentNotes = [] } = useAtomValue(recentNoteAtom);
  const [filterText, setFilterText] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [sortMode, setSortMode] =
    useState<NoteLibrarySortMode>("updated-desc");
  const [statusFilter, setStatusFilter] = useState<"all" | NoteStatus>("all");
  const [publishedFilter, setPublishedFilter] = useState<
    "all" | "published" | "unpublished"
  >("all");
  const [tagsFilter, setTagsFilter] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveCandidates, setMoveCandidates] = useState<Note[]>([]);
  const [expandedLibraryNodeIds, setExpandedLibraryNodeIds] = useAtom(
    libraryExpandedNodesAtom,
  );

  const { rows: libraryRows, viewMode } = useMemo(
    () =>
      getNoteLibraryRows({
        expandedIds: expandedLibraryNodeIds,
        filterText,
        notes: allNotes,
        publishedFilter,
        sortMode,
        statusFilter,
        tagsFilter,
      }),
    [allNotes, expandedLibraryNodeIds, filterText, publishedFilter, sortMode, statusFilter, tagsFilter],
  );

  const availableTags = useMemo(
    () => getAvailableLibraryTags(allNotes),
    [allNotes],
  );

  const selectedNotes = useMemo(() => {
    const selectedSet = new Set(selectedIds);
    return allNotes.filter((note) => selectedSet.has(note._id));
  }, [allNotes, selectedIds]);

  const moveTargets = useMemo(
    () => getRecentTargetNotes(recentNotes, allNotes),
    [allNotes, recentNotes],
  );

  const blockedMoveTargetIds = useMemo(
    () => collectBlockedMoveTargetIds(moveCandidates, allNotes),
    [allNotes, moveCandidates],
  );

  const visibleIds = useMemo(
    () => libraryRows.map((row) => row.note._id),
    [libraryRows],
  );
  const visibleSelectedCount = visibleIds.filter((id) =>
    selectedIds.includes(id),
  ).length;
  const allVisibleSelected =
    visibleIds.length > 0 && visibleSelectedCount === visibleIds.length;
  const partiallyVisibleSelected =
    visibleSelectedCount > 0 && visibleSelectedCount < visibleIds.length;
  const hasFilters = Boolean(filterText.trim() || statusFilter !== "all" || publishedFilter !== "all" || tagsFilter.length);
  /** 清除影响结果的条件，保留用户选择的排列顺序。 */
  const clearFilters = () => {
    setFilterText("");
    setTagsFilter([]);
    setStatusFilter("all");
    setPublishedFilter("all");
  };
  const actions = useNoteLibraryActions({
    allNotes,
    blockedMoveTargetIds,
    moveCandidates,
    owner,
    refetch,
    setMoveCandidates,
    setMoveOpen,
    setSelectedIds,
  });
  const markdownImport = useMarkdownNoteImport({
    owner,
    refetch,
  });

  const toggleSelected = (checked: boolean, noteId: string) => {
    const cascadeIds = getNoteCascadeIds([noteId], allNotes);
    const cascadeSet = new Set(cascadeIds);

    setSelectedIds((current) => {
      if (checked) {
        return Array.from(new Set([...current, ...cascadeIds]));
      }

      return current.filter((id) => !cascadeSet.has(id));
    });
  };

  const toggleAllVisible = (checked: boolean) => {
    const visibleCascadeIds = getNoteCascadeIds(visibleIds, allNotes);
    const visibleSet = new Set(visibleCascadeIds);

    setSelectedIds((current) => {
      if (!checked) return current.filter((id) => !visibleSet.has(id));
      return Array.from(new Set([...current, ...visibleCascadeIds]));
    });
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  const toggleLibraryNodeExpanded = (noteId: string) => {
    setExpandedLibraryNodeIds((current) => {
      if (current.includes(noteId)) {
        return current.filter((id) => id !== noteId);
      }

      return [...current, noteId];
    });
  };

  const revealInTree = (noteId: string) => {
    const ancestorIds = getNoteAncestorIds(noteId, allNotes);
    setExpandedLibraryNodeIds((current) =>
      Array.from(new Set([...current, ...ancestorIds])),
    );
    setFilterText("");
    setSearchOpen(false);
  };

  return {
    ...actions,
    ...markdownImport,
    allVisibleSelected,
    availableTags,
    blockedMoveTargetIds,
    clearSelection,
    contextHolder: null,
    hasFilters,
    clearFilters,
    filterText,
    libraryRows,
    allNotes,
    recentNotes,
    isError,
    isLoading,
    moveOpen,
    moveTargets,
    owner,
    partiallyVisibleSelected,
    refetch,
    searchOpen,
    selectedIds,
    selectedNotes,
    setFilterText,
    setPublishedFilter,
    setSearchOpen,
    setSortMode,
    setStatusFilter,
    setTagsFilter,
    sortMode,
    publishedFilter,
    statusFilter,
    tagsFilter,
    toggleAllVisible,
    toggleLibraryNodeExpanded,
    toggleSelected,
    revealInTree,
    visibleIds,
    viewMode,
  };
};
