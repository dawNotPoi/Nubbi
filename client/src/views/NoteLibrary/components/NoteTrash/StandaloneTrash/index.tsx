import MobileSecondaryHeader from "@/components/layout/mobile/MobileSecondaryHeader";
import { useIsMobile } from "@/hooks/useIsMobile";
import type { ReactElement } from "react";
import { useNoteTrashController } from "../hooks/useNoteTrashController";
import MobileTrash from "./MobileTrash";
import { TrashBatchBar } from "./TrashBatchBar";
import { TrashNoteList } from "./TrashNoteList";
import { TrashToolbar } from "./TrashToolbar";

/**
 * @returns 共享同一查询和操作控制器的手机回收站或原有宽屏列表。
 */
export default function StandaloneTrash(): ReactElement {
  const trash = useNoteTrashController("individual");
  const isMobile = useIsMobile();
  if (isMobile) return <MobileTrash trash={trash} />;

  const { selection } = trash;
  const hasFilters = Boolean(trash.filterText.trim()) || trash.sourceFilter !== "all";

  return (
    <div className="flex min-h-full min-w-0 flex-col text-text-primary">
      <MobileSecondaryHeader title="回收站" />

      <div className="mx-auto w-full max-w-6xl px-3 pb-[max(28px,env(safe-area-inset-bottom))] pt-4 sm:px-8">
        {trash.total > 0 && (
          <p className="mb-3 px-1 text-xs leading-5 text-text-muted">
            恢复时保留原层级，永久删除后无法恢复。
          </p>
        )}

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

        <TrashNoteList
          allVisibleSelected={selection.allVisibleSelected}
          busy={trash.busy}
          emptyDescription={hasFilters ? "未找到匹配结果" : "回收站为空"}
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
      </div>

      <TrashBatchBar
        busy={trash.busy}
        onClear={selection.clearSelection}
        onPurge={() => trash.confirmPurge(selection.selectedNotes)}
        onRestore={() => void trash.restoreNotes(selection.selectedNotes)}
        restoreBlocked={trash.restoreBlocked}
        selectedCount={selection.selectedNotes.length}
        topLevelCount={trash.topLevelCount}
      />
    </div>
  );
}
