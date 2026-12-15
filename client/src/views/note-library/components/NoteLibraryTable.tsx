import type { Note } from "@/api/note";
import type {
  NoteLibraryRow as NoteLibraryRowModel,
  NoteLibraryViewMode,
} from "@/lib/note/library";
import type { CSSProperties, ReactElement } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CircleAlert, NotebookPen, Plus, Search } from "lucide-react";
import { NoteLibraryBatchActionBar } from "./NoteLibraryBatchActionBar";
import { NoteLibraryRow } from "./NoteLibraryRow";
import { NoteLibrarySkeleton } from "./NoteLibrarySkeleton";

type NoteLibraryTableProps = {
  allVisibleSelected: boolean;
  hasFilters: boolean;
  onClearFilters: () => void;
  isError: boolean;
  isLoading: boolean;
  moving: boolean;
  owner: string;
  partiallyVisibleSelected: boolean;
  rows: NoteLibraryRowModel[];
  selectedIds: string[];
  selectedNotes: Note[];
  visibleIds: string[];
  viewMode: NoteLibraryViewMode;
  onClearSelection: () => void;
  onCreate: () => void;
  onDelete: (notes: Note[]) => void;
  onMove: (notes: Note[]) => void;
  onOpen: (note: Note) => void;
  onRename: (note: Note, title: string) => void;
  onRevealInTree: (noteId: string) => void;
  onRetry: () => void;
  onToggle: (checked: boolean, noteId: string) => void;
  onToggleAll: (checked: boolean) => void;
  onToggleExpand: (noteId: string) => void;
};

/**
 * 共用自适应列轨道，选择记录时在表头显示批量操作。
 * @param props 表格数据、选择状态和原有业务回调。
 * @returns 笔记库表格及其加载、错误和空状态。
 */
export function NoteLibraryTable({
  allVisibleSelected,
  hasFilters,
  onClearFilters,
  isError,
  isLoading,
  moving,
  onClearSelection,
  onCreate,
  onDelete,
  onMove,
  onOpen,
  onRename,
  onRevealInTree,
  onRetry,
  onToggle,
  onToggleAll,
  onToggleExpand,
  owner,
  partiallyVisibleSelected,
  rows,
  selectedIds,
  selectedNotes,
  visibleIds,
  viewMode,
}: NoteLibraryTableProps): ReactElement {
  const hasSelection = selectedNotes.length > 0;

  return (
    <section aria-label="笔记目录" style={{ "--note-name-offset": viewMode === "tree" ? "54px" : "28px" } as CSSProperties}>
      <div className="note-library__grid note-library__columns">
        <div className="flex items-center justify-center">
          <Checkbox
            aria-label="选择全部可见笔记"
            checked={allVisibleSelected}
            disabled={visibleIds.length === 0}
            indeterminate={partiallyVisibleSelected}
            onCheckedChange={(checked) => onToggleAll(checked)}
          />
        </div>
        {hasSelection ? (
          <div className="flex min-w-0 items-center [grid-column:2/-1]">
            <NoteLibraryBatchActionBar
              moving={moving}
              selectedCount={selectedNotes.length}
              onClear={onClearSelection}
              onDelete={() => onDelete(selectedNotes)}
              onMove={() => onMove(selectedNotes)}
            />
          </div>
        ) : (
          <>
            <span className="note-library__name-heading">笔记名称</span>
            <span className="note-library__time-heading">修改时间</span>
            <span className="note-library__status-heading">状态与标签</span>
            <span className="justify-self-end pr-2">操作</span>
          </>
        )}
      </div>

      {isLoading || !owner ? (
        <NoteLibrarySkeleton />
      ) : isError ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center px-6 text-center">
          <span className="grid size-11 place-items-center rounded-control bg-[var(--danger-bg)] text-[var(--danger-text)]">
            <CircleAlert className="size-5" />
          </span>
          <p className="mt-3 text-sm font-medium text-text-primary">笔记加载失败</p>
          <p className="mt-1 text-[13px] text-text-muted">请检查连接后重新加载。</p>
          <Button className="mt-4" onClick={onRetry} variant="outline" size="sm">重试</Button>
        </div>
      ) : rows.length === 0 ? (
        <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 px-6 text-center">
          <span className="grid size-11 place-items-center rounded-control bg-bg-panel text-text-muted">
            {hasFilters ? <Search className="size-5" /> : <NotebookPen className="size-5" />}
          </span>
          <p className="text-sm font-medium">{hasFilters ? "没有匹配的笔记" : "还没有笔记"}</p>
          {hasFilters ? (
            <Button onClick={onClearFilters} size="sm" variant="outline">清除搜索与筛选</Button>
          ) : (
            <Button icon={<Plus />} onClick={onCreate} size="sm" variant="primary">新建笔记</Button>
          )}
        </div>
      ) : (
        <ul>
          {rows.map((row) => (
            <NoteLibraryRow
              key={row.note._id}
              row={row}
              selected={selectedIds.includes(row.note._id)}
              viewMode={viewMode}
              onDelete={(targetNote) => onDelete([targetNote])}
              onMove={onMove}
              onOpen={onOpen}
              onRename={onRename}
              onRevealInTree={onRevealInTree}
              onToggle={onToggle}
              onToggleExpand={onToggleExpand}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
