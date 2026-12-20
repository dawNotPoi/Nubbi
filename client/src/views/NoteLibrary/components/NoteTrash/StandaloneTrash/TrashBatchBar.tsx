import MobileBatchActionBar from "@/components/layout/mobile/MobileBatchActionBar";
import { Button } from "@/components/ui/button";
import { RotateCcw, Trash2, X } from "lucide-react";
import type { ReactElement } from "react";

type TrashBatchBarProps = {
  busy: boolean;
  restoreBlocked: boolean;
  selectedCount: number;
  topLevelCount: number;
  onClear: () => void;
  onPurge: () => void;
  onRestore: () => void;
};

/**
 * @param props 当前选择数量、可恢复性及批量操作。
 * @returns 选择后出现的操作栏，无选择时隐藏。
 */
export function TrashBatchBar({
  busy,
  onClear,
  onPurge,
  onRestore,
  restoreBlocked,
  selectedCount,
  topLevelCount,
}: TrashBatchBarProps): ReactElement | null {
  if (selectedCount === 0) return null;

  return (
    <MobileBatchActionBar>
      <div>
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <span className="text-[12px] text-text-muted">
            已选 {selectedCount} 项 · 处理 {topLevelCount} 个顶层项
          </span>
          <Button
            className="h-11 rounded-control"
            disabled={busy}
            icon={<X className="size-4" />}
            onClick={onClear}
            size="sm"
            variant="ghost"
          >
            取消
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button
            className="h-11 rounded-control"
            disabled={busy || restoreBlocked}
            icon={<RotateCcw className="size-4" />}
            onClick={onRestore}
            size="sm"
          >
            恢复
          </Button>
          <Button
            className="h-11 rounded-control"
            disabled={busy}
            icon={<Trash2 className="size-4" />}
            onClick={onPurge}
            size="sm"
            variant="destructive"
          >
            永久删除
          </Button>
        </div>
        {restoreBlocked ? (
          <div className="mt-2 px-1 text-[11px] leading-4 text-[var(--danger-text)]">
            选中项的父级仍在回收站，请一并选择父级
          </div>
        ) : null}
      </div>
    </MobileBatchActionBar>
  );
}
