import MobileListState from "@/components/layout/mobile/MobileListState";
import { Checkbox } from "@/components/ui/checkbox";
import { Clock3, FileText, RotateCcw, ShieldAlert } from "lucide-react";
import type { ReactElement } from "react";
import type { TrashNoteRow as TrashNoteRowModel } from "../model/trash";
import { TrashNoteRow } from "./TrashNoteRow";

type TrashNoteListProps = {
  allVisibleSelected: boolean;
  busy: boolean;
  emptyDescription: string;
  isError: boolean;
  isLoading: boolean;
  partiallyVisibleSelected: boolean;
  rows: TrashNoteRowModel[];
  selectedIds: ReadonlySet<string>;
  showPath: boolean;
  onPurge: (row: TrashNoteRowModel) => void;
  onRestore: (row: TrashNoteRowModel) => void;
  onRetry: () => void;
  onToggle: (checked: boolean, noteId: string) => void;
  onToggleAll: (checked: boolean) => void;
};

/**
 * @param props 可见行、请求状态及逐行操作。
 * @returns 原独立回收站的列表、占位或空态。
 */
export function TrashNoteList({
  allVisibleSelected,
  busy,
  emptyDescription,
  isError,
  isLoading,
  onPurge,
  onRestore,
  onRetry,
  onToggle,
  onToggleAll,
  partiallyVisibleSelected,
  rows,
  selectedIds,
  showPath,
}: TrashNoteListProps): ReactElement {
  return (
    <section className="min-w-0">
      <div className="hidden h-10 grid-cols-[40px_minmax(0,1fr)_128px_148px_176px] items-center border-b border-border-toolbar px-2 text-xs text-text-muted md:grid">
        <div className="flex items-center justify-center">
          <Checkbox
            checked={allVisibleSelected}
            disabled={busy || rows.length === 0}
            indeterminate={partiallyVisibleSelected}
            onCheckedChange={onToggleAll}
          />
        </div>
        <div className="flex items-center gap-2">
          <FileText className="size-4" />
          笔记
        </div>
        <span>来源 / 状态</span>
        <div className="flex items-center gap-2">
          <Clock3 className="size-4" />
          删除时间
        </div>
        <div className="flex items-center gap-2">
          <RotateCcw className="size-4" />
          恢复 / 永久删除
        </div>
      </div>

      {isLoading ? (
        <MobileListState status="loading" message="正在加载回收站" rows={7} />
      ) : isError ? (
        <MobileListState status="error" message="回收站加载失败" onRetry={onRetry} />
      ) : rows.length === 0 ? (
        <div className="workspace-page__empty" role="status">
          <FileText aria-hidden="true" />
          <p>{emptyDescription}</p>
        </div>
      ) : (
        <ul className="m-0 list-none p-0">
          {rows.map((row) => (
            <TrashNoteRow
              busy={busy}
              key={row.note._id}
              onPurge={() => onPurge(row)}
              onRestore={() => onRestore(row)}
              onToggle={(checked) => onToggle(checked, row.note._id)}
              row={row}
              selected={selectedIds.has(row.note._id)}
              showPath={showPath}
            />
          ))}
        </ul>
      )}

      {!isLoading && !isError && rows.length > 0 ? (
        <div className="flex items-start gap-2 border-b border-border-toolbar px-2 py-3 text-[11px] leading-4 text-text-subtle md:items-center md:py-2 md:text-xs">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 md:mt-0" />
          永久删除会同时删除子笔记，操作不可撤销。
        </div>
      ) : null}
    </section>
  );
}
