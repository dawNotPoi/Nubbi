import type { Note } from "@/api/note";
import { useLayoutEffect, useRef, type ReactElement } from "react";
import type { NoteLibraryActions } from "../../hooks/useNoteLibraryActions";
import type { NoteDirectory } from "../../hooks/useNoteLibraryController";
import type { NoteSelection } from "../../hooks/useNoteSelection";
import { NoteLibraryBatchActionBar } from "./NoteLibraryBatchActionBar";
import { NoteLibraryEmpty } from "./NoteLibraryEmpty";
import NoteLibraryRow from "./NoteLibraryRow";
import "./style.css";

interface NoteLibraryListProps {
  directory: NoteDirectory;
  selection: NoteSelection;
  actions: NoteLibraryActions;
  moving: boolean;
  onMove: (notes: Note[]) => void;
}

/**
 * 目录与批量栏分开占位，列表将整批选择转换为各行独立的状态和回调。
 * @param props 可见目录、勾选、笔记操作与移动入口。
 * @returns 可独立滚动的列表和底部批量栏。
 */
export default function NoteLibraryList({
  directory,
  selection,
  actions,
  moving,
  onMove,
}: NoteLibraryListProps): ReactElement {
  const list = useRef<HTMLUListElement>(null);
  const locateId = useRef<string | null>(null);
  const { rows, viewMode, isLoading, isError } = directory;
  const { selectedIds, partialIds, selectedNotes, toggleSelected } = selection;
  const selecting = selectedIds.size > 0;
  const searching = viewMode === "search";
  const showRows = !isLoading && !isError && rows.length > 0;

  // 首次出现批量栏时视口变矮，仅在被挤出视口时滚动最短距离。
  useLayoutEffect(() => {
    if (!selecting) return;
    list.current?.querySelector("li[data-selected]")?.scrollIntoView({ block: "nearest" });
  }, [selecting]);

  // 清除过滤条件并展开祖先后，目标行才会挂载。
  useLayoutEffect(() => {
    if (searching || !locateId.current) return;
    const target = document.getElementById(`note-title-${locateId.current}`);
    locateId.current = null;
    target?.scrollIntoView({ block: "center" });
    target?.focus({ preventScroll: true });
  }, [rows, searching]);

  /** 记住要归还焦点的搜索结果。 */
  const locate = (id: string): void => {
    locateId.current = id;
    directory.revealInTree(id);
  };

  return (
    <section
      className="note-library__list"
      data-search={searching || undefined}
      aria-label="笔记目录"
    >
      {showRows ? (
        <ul ref={list} className="note-library__rows">
          {rows.map((row) => {
            const { note } = row;
            const id = note._id;
            return (
              <NoteLibraryRow
                key={id}
                row={row}
                selected={selectedIds.has(id)}
                partial={partialIds.has(id)}
                onToggle={(checked) => toggleSelected(checked, id)}
                onExpand={() => directory.toggleExpanded(id)}
                onLocate={searching ? () => locate(id) : undefined}
                onOpen={() => actions.openNote(note)}
                onRename={(title) => void actions.renameNote(note, title)}
                onMove={() => onMove([note])}
                onRecycle={() => actions.confirmRecycle([note])}
              />
            );
          })}
        </ul>
      ) : (
        <NoteLibraryEmpty
          loading={isLoading}
          failed={isError}
          onRetry={() => void directory.refetch()}
          onClear={directory.hasFilters ? directory.clearFilters : undefined}
          canCreate={actions.canCreate}
          creating={actions.creating}
          onCreate={() => void actions.createAndOpen()}
        />
      )}
      <NoteLibraryBatchActionBar
        selection={selection}
        hasRows={showRows}
        moving={moving}
        onMove={() => onMove(selectedNotes)}
        onRecycle={() => actions.confirmRecycle(selectedNotes)}
      />
    </section>
  );
}
