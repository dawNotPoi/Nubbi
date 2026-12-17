import MobileSecondaryHeader from "@/components/layout/MobileSecondaryHeader";
import { TrashBatchBar } from "./TrashBatchBar";
import { TrashNoteList } from "./TrashNoteList";
import { TrashToolbar } from "./TrashToolbar";
import { useNoteTrashController } from "../hooks/useNoteTrashController";
import type { ReactElement } from "react";

/**
 * @returns 原独立回收站路由的列表与批量操作。
 */
export default function StandaloneTrash(): ReactElement {
  const trash = useNoteTrashController("individual");
  const { selection } = trash;
  const hasFilters = Boolean(trash.filterText.trim()) || trash.sourceFilter !== "all";

  return (
    <div className="min-h-full min-w-0 text-text-primary max-md:bg-background">
      <MobileSecondaryHeader title="回收站" />

      <main className="mx-auto w-full max-w-6xl px-3 pb-[max(28px,env(safe-area-inset-bottom))] pt-4 sm:px-8 md:px-8 md:pb-16 md:pt-5 lg:px-12">
        <p className="mb-3 px-1 text-[12px] leading-5 text-text-muted">
          恢复会保留原有层级；永久删除不可撤销。
        </p>

        <TrashToolbar
          disabled={trash.busy}
          filterText={trash.filterText}
          onFilterTextChange={trash.setFilterText}
          onRefresh={() => void trash.refetch()}
          onSourceFilterChange={trash.setSourceFilter}
          refreshing={trash.isFetching && !trash.isLoading}
          sourceFilter={trash.sourceFilter}
          total={trash.total}
        />

        <TrashBatchBar
          busy={trash.busy}
          onClear={selection.clearSelection}
          onPurge={() => trash.confirmPurge(selection.selectedNotes)}
          onRestore={() => void trash.restoreNotes(selection.selectedNotes)}
          restoreBlocked={trash.restoreBlocked}
          selectedCount={selection.selectedNotes.length}
          topLevelCount={trash.topLevelCount}
        />

        <TrashNoteList
          allVisibleSelected={selection.allVisibleSelected}
          busy={trash.busy}
          emptyDescription={hasFilters ? "没有匹配的回收站笔记" : "回收站为空"}
          isError={trash.isError}
          isLoading={trash.isLoading}
          onPurge={(row) => trash.confirmPurge([row.note])}
          onRestore={(row) => void trash.restoreNotes([row.note])}
          onRetry={() => void trash.refetch()}
          onToggle={selection.toggleSelected}
          onToggleAll={selection.toggleAllVisible}
          partiallyVisibleSelected={selection.partiallyVisibleSelected}
          rows={trash.rows}
          selectedIds={selection.selectedIds}
          showPath={hasFilters}
        />
      </main>
    </div>
  );
}
