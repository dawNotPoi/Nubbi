import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Tooltip } from "@/components/ui/tooltip";
import { FolderInput, Trash2, X } from "lucide-react";
import type { ReactElement } from "react";
import type { NoteSelection } from "../../hooks/useNoteSelection";

type BatchActionBarProps = {
  selection: NoteSelection;
  hasRows: boolean;
  moving: boolean;
  onMove: () => void;
  onRecycle: () => void;
};

/**
 * 全选只作用于当前结果及其子树，实际提交范围包含筛选前保留的选择。
 * @param props 选择状态和真实的移动、回收回调。
 * @returns 目录底部批量操作栏，未勾选时不占空间。
 */
export function NoteLibraryBatchActionBar({
  selection,
  hasRows,
  moving,
  onMove,
  onRecycle,
}: BatchActionBarProps): ReactElement | null {
  const { selectedNotes, hiddenCount } = selection;
  if (!selectedNotes.length) return null;
  return (
    <div className="note-library__batch" role="group" aria-label="批量整理笔记">
      <Tooltip content="选择当前结果及其子笔记">
        <Checkbox
          aria-label="选择当前结果及其子笔记"
          checked={selection.allVisibleSelected}
          indeterminate={selection.partiallyVisibleSelected}
          disabled={!hasRows || moving}
          onCheckedChange={selection.toggleAllVisible}
        />
      </Tooltip>
      <div className="note-library__count" role="status">
        <strong>已选 {selectedNotes.length} 篇</strong>
        {hiddenCount > 0 && <span>含 {hiddenCount} 篇未显示</span>}
      </div>
      <Button
        variant="ghost"
        size="sm"
        icon={<FolderInput aria-hidden="true" />}
        disabled={moving}
        onClick={onMove}
      >
        移动
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="note-library__recycle"
        icon={<Trash2 aria-hidden="true" />}
        disabled={moving}
        onClick={onRecycle}
      >
        移入回收站
      </Button>
      <span className="note-library__divider" aria-hidden="true" />
      <Tooltip content="取消选择 (Esc)">
        <Button
          aria-label="取消选择"
          variant="ghost"
          size="icon-xs"
          onClick={selection.clearSelection}
        >
          <X aria-hidden="true" />
        </Button>
      </Tooltip>
    </div>
  );
}
