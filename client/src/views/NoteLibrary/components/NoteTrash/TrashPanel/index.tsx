import WorkspaceSearchInput from "@/components/layout/workspace/WorkspaceSearchInput";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogClose, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { ChevronDown, RefreshCw, Search, Trash2, Undo2, X } from "lucide-react";
import type { ReactElement } from "react";
import { NoteLibraryOptionMenu } from "../../NoteLibraryOptionMenu";
import { useNoteTrashController } from "../hooks/useNoteTrashController";
import { TrashActions } from "./TrashActions";
import { TrashPanelRow } from "./TrashPanelRow";

const SOURCE_OPTIONS = [
  { label: "全部来源", value: "all" },
  { label: "我的笔记", value: "user" },
  { label: "Agent", value: "agent" },
] as const;

/**
 * @returns 面板打开时才加载的回收站，查询与后方笔记目录互相独立。
 */
export default function TrashPanel(): ReactElement {
  const trash = useNoteTrashController("subtree");
  const { selection } = trash;
  const count = selection.selectedNotes.length;
  const filtered = Boolean(trash.filterText.trim()) || trash.sourceFilter !== "all";
  const refreshing = trash.isFetching && !trash.isLoading;
  const showRows = !trash.isLoading && !trash.isError && trash.rows.length > 0;
  const showSelection = showRows || count > 0;
  const resultCount = filtered ? `匹配 ${trash.rows.length} 篇` : `共 ${trash.total} 篇`;

  /** 清空本面板的搜索与来源，保留其他查询中的勾选。 */
  const clearFilters = (): void => {
    trash.setFilterText("");
    trash.setSourceFilter("all");
  };

  return (
    <>
      <div className="note-trash__heading">
        <span className="note-trash__icon">
          <Trash2 aria-hidden="true" />
        </span>
        <DialogTitle>笔记回收站</DialogTitle>
        <Tooltip content="刷新">
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="刷新回收站"
            disabled={trash.busy || trash.isFetching}
            onClick={() => void trash.refetch()}
          >
            <RefreshCw
              aria-hidden="true"
              className={refreshing ? "motion-safe:animate-spin" : undefined}
            />
          </Button>
        </Tooltip>
        <DialogClose render={<Button variant="ghost" size="icon-xs" aria-label="关闭回收站" />}>
          <X aria-hidden="true" />
        </DialogClose>
      </div>
      <div className="note-trash__tools">
        <WorkspaceSearchInput
          placeholder="搜索已删除的笔记"
          ariaLabel="搜索已删除的笔记"
          value={trash.filterText}
          onChange={trash.setFilterText}
        />
        <NoteLibraryOptionMenu
          label="笔记来源"
          options={SOURCE_OPTIONS}
          value={trash.sourceFilter}
          onValueChange={trash.setSourceFilter}
          trigger={
            <Button variant="ghost" size="toolbar">
              {SOURCE_OPTIONS.find((option) => option.value === trash.sourceFilter)?.label}
              <ChevronDown aria-hidden="true" />
            </Button>
          }
        />
      </div>
      {showSelection && (
        <div className="note-trash__selection" role="group" aria-label="整理回收站">
          <Checkbox
            aria-label="选择回收站当前结果和子笔记"
            disabled={trash.busy || !trash.rows.length}
            checked={selection.allVisibleSelected}
            indeterminate={selection.partiallyVisibleSelected}
            onCheckedChange={selection.toggleAllVisible}
          />
          {count ? (
            <>
              <span className="mr-auto" role="status">
                已选 {count} 篇{selection.hiddenCount > 0 && ` · ${selection.hiddenCount} 篇未显示`}
              </span>
              <TrashActions
                busy={trash.busy}
                label={`选中的 ${count} 篇笔记`}
                blocked={trash.restoreBlocked}
                onRestore={() => void trash.restoreNotes(selection.selectedNotes)}
                onPurge={() => trash.confirmPurge(selection.selectedNotes)}
              />
              <span className="note-library__divider" aria-hidden="true" />
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label="清除回收站选择"
                onClick={selection.clearSelection}
                disabled={trash.busy}
              >
                <X aria-hidden="true" />
              </Button>
            </>
          ) : (
            <span role="status">{resultCount}</span>
          )}
        </div>
      )}
      <div className="note-trash__list" aria-busy={trash.isFetching}>
        {showRows ? (
          <ul>
            {trash.rows.map((row) => (
              <TrashPanelRow
                key={row.note._id}
                row={row}
                filtered={filtered}
                busy={trash.busy}
                selected={selection.selectedIds.has(row.note._id)}
                partial={selection.partialIds.has(row.note._id)}
                onToggle={(checked) => selection.toggleSelected(checked, row.note._id)}
                onRestore={() => void trash.restoreNotes([row.note])}
                onPurge={() => trash.confirmPurge([row.note])}
              />
            ))}
          </ul>
        ) : (
          <TrashListEmpty
            failed={trash.isError}
            loading={trash.isLoading}
            onRetry={() => void trash.refetch()}
            onClear={filtered ? clearFilters : undefined}
          />
        )}
      </div>
      <DialogDescription className={showSelection ? "note-trash__foot" : "sr-only"}>
        <Undo2 aria-hidden="true" size={16} />
        {trash.restoreBlocked ? "请先恢复父笔记" : "笔记将恢复到原目录"}
      </DialogDescription>
    </>
  );
}

interface TrashListEmptyProps {
  failed: boolean;
  loading: boolean;
  onRetry: () => void;
  onClear?: () => void;
}

/** 首次加载、请求失败和空结果各自提供对应反馈，筛选无结果时可以直接清除条件。 */
function TrashListEmpty({ failed, loading, onRetry, onClear }: TrashListEmptyProps): ReactElement {
  if (failed) {
    return (
      <div className="workspace-page__empty" role="alert">
        回收站加载失败
        <Button variant="outline" onClick={onRetry}>
          重试
        </Button>
      </div>
    );
  }
  if (loading)
    return (
      <div className="workspace-page__empty" role="status">
        <span className="sr-only">加载中…</span>
        <span aria-hidden="true" className="size-6 rounded-control bg-skeleton motion-safe:animate-pulse" />
      </div>
    );

  const Icon = onClear ? Search : Trash2;
  return (
    <div className="workspace-page__empty" role="status">
      <Icon aria-hidden="true" />
      <p>{onClear ? "未找到匹配结果" : "回收站为空"}</p>
      {onClear && (
        <Button variant="outline" onClick={onClear}>
          清除筛选
        </Button>
      )}
    </div>
  );
}
