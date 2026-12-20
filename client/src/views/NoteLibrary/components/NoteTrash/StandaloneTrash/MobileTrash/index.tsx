import MobileBatchActionBar from "@/components/layout/mobile/MobileBatchActionBar";
import MobileHeaderActionButton from "@/components/layout/mobile/MobileHeaderActionButton";
import MobileListState from "@/components/layout/mobile/MobileListState";
import MobileSearchHeader from "@/components/layout/mobile/MobileSearchHeader";
import MobileSecondaryHeader from "@/components/layout/mobile/MobileSecondaryHeader";
import MobileSelectionHeader from "@/components/layout/mobile/MobileSelectionHeader";
import { useMobileListMode } from "@/components/layout/mobile/useMobileListMode";
import { Button } from "@/components/ui/button";
import { routes } from "@/utils/routes";
import { RefreshCw, RotateCcw, Search, Trash2 } from "lucide-react";
import { useState, type ReactElement } from "react";
import type { NoteTrashController } from "../../hooks/useNoteTrashController";
import type { TrashNoteRow } from "../../model/trash";
import MobileTrashActionsSheet from "./MobileTrashActionsSheet";
import MobileTrashFilterSheet from "./MobileTrashFilterSheet";
import MobileTrashRow from "./MobileTrashRow";

/**
 * 搜索与选择共用同一组可见行，恢复与删除始终交给回收站控制器按实际子树处理。
 * @param props 独立回收站提供的查询、筛选、选择和业务动作。
 * @returns 手机回收站的浏览、搜索或多选视图。
 */
export default function MobileTrash({ trash }: { trash: NoteTrashController }): ReactElement {
  const { busy, filterText, rows, selection, sourceFilter } = trash;
  const { selectedNotes, selectedIds } = selection;
  const [actionId, setActionId] = useState<string | null>(null);
  const list = useMobileListMode({
    initialSearch: Boolean(filterText),
    selectedCount: selectedNotes.length,
  });
  const selecting = list.mode === "selection";
  const hasFilters = Boolean(filterText.trim()) || sourceFilter !== "all";
  const actionRow = actionId ? rows.find(({ note }) => note._id === actionId) : undefined;

  /**
   * @param row 通过长按或更多菜单选中的笔记。
   * @returns 无返回值。
   */
  function enterSelection(row: TrashNoteRow): void {
    if (busy) return;
    list.enterSelection();
    selection.toggleSelected(true, row.note._id);
  }

  /**
   * 选择时不切换数据源，清空选择后可继续原搜索。
   * @returns 与当前模式对应的顶栏。
   */
  function renderHeader(): ReactElement {
    if (selecting) {
      return (
        <MobileSelectionHeader
          disabled={busy}
          selectedCount={selectedNotes.length}
          selectAll={{
            checked: selection.allVisibleSelected,
            onChange: selection.toggleAllVisible,
          }}
          onCancel={() => {
            selection.clearSelection();
            list.exitSelection();
          }}
        />
      );
    }
    if (list.mode === "search") {
      return (
        <MobileSearchHeader
          label="搜索回收站"
          placeholder="搜索回收站标题"
          value={filterText}
          onChange={trash.setFilterText}
          onBack={() => {
            trash.setFilterText("");
            list.exitSearch();
          }}
        />
      );
    }
    return (
      <MobileSecondaryHeader
        title="回收站"
        fallback={routes.noteLib}
        action={
          <MobileHeaderActionButton label="搜索回收站" icon={Search} onClick={list.enterSearch} />
        }
      />
    );
  }

  /**
   * @returns 当前查询状态对应的占位、重试或可操作列表。
   */
  function renderList(): ReactElement {
    if (trash.isLoading) return <MobileListState status="loading" message="正在加载回收站" />;
    if (trash.isError) {
      return (
        <MobileListState
          status="error"
          message="回收站加载失败"
          onRetry={() => void trash.refetch()}
        />
      );
    }
    if (!rows.length) {
      return (
        <MobileListState
          status="empty"
          message={hasFilters ? "没有匹配的回收站笔记" : "回收站为空"}
          icon={Trash2}
          iconClassName="bg-bg-panel text-text-muted"
        />
      );
    }
    return (
      <ul aria-label="回收站笔记" aria-busy={busy}>
        {rows.map((row) => {
          const id = row.note._id;
          const selected = selectedIds.has(id);
          return (
            <MobileTrashRow
              key={id}
              row={row}
              busy={busy}
              showPath={hasFilters}
              selecting={selecting}
              selected={selected}
              onActions={() => setActionId(id)}
              onSelect={() => enterSelection(row)}
              onToggle={() => selection.toggleSelected(!selected, id)}
            />
          );
        })}
      </ul>
    );
  }

  return (
    <div className="flex min-h-full min-w-0 flex-col bg-surface text-text-primary">
      {renderHeader()}
      <div className="px-3">
        {!selecting && (
          <div className="flex min-h-12 items-center gap-1 border-b border-border-row">
            <span
              className="min-w-0 flex-1 truncate pl-2 text-xs tabular-nums text-text-muted"
              aria-live="polite"
            >
              {hasFilters ? `匹配 ${rows.length} 项` : `共 ${trash.total} 项`}
            </span>
            <MobileTrashFilterSheet
              value={sourceFilter}
              disabled={busy}
              onApply={trash.setSourceFilter}
            />
            <MobileHeaderActionButton
              label={trash.isFetching ? "正在刷新回收站" : "刷新回收站"}
              icon={RefreshCw}
              disabled={busy || trash.isFetching}
              aria-busy={trash.isFetching}
              onClick={() => void trash.refetch()}
            />
          </div>
        )}
        {renderList()}
        {!selecting && (
          <div className="pb-[max(16px,env(safe-area-inset-bottom))]">
            {!trash.isError && rows.length > 0 && (
              <p className="px-2 py-3 text-xs leading-5 text-text-muted">
                永久删除会同时删除子笔记，操作不可撤销。
              </p>
            )}
          </div>
        )}
      </div>
      {selecting && (
        <MobileBatchActionBar>
          <div className="space-y-2">
            {trash.restoreBlocked ? (
              <p role="status" className="px-1 text-xs leading-5 text-text-muted">
                父笔记仍在回收站，请先恢复父笔记或一并选择。
              </p>
            ) : trash.topLevelCount < selectedNotes.length ? (
              <p className="px-1 text-xs text-text-muted">
                将处理 {trash.topLevelCount} 篇顶层笔记及其子笔记
              </p>
            ) : null}
            <div className="grid grid-cols-2 gap-2">
              <Button
                className="h-11"
                disabled={busy || trash.restoreBlocked}
                icon={<RotateCcw aria-hidden="true" />}
                variant="outline"
                onClick={() => void trash.restoreNotes(selectedNotes)}
              >
                恢复
              </Button>
              <Button
                className="h-11"
                disabled={busy}
                icon={<Trash2 aria-hidden="true" />}
                variant="destructive"
                onClick={() => trash.confirmPurge(selectedNotes)}
              >
                永久删除
              </Button>
            </div>
          </div>
        </MobileBatchActionBar>
      )}
      <MobileTrashActionsSheet
        row={actionRow}
        busy={busy}
        onClose={() => setActionId(null)}
        onSelect={enterSelection}
        onRestore={({ note }) => void trash.restoreNotes([note])}
        onPurge={({ note }) => trash.confirmPurge([note])}
      />
    </div>
  );
}
