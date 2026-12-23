import { ArrowDown, ArrowUp } from "lucide-react";
import type { ReactElement } from "react";
import type { FileSortMode } from "../../model/file";

interface FileListHeaderProps {
  total: number;
  selectedCount: number;
  sortMode: FileSortMode;
  onSort: (mode: FileSortMode) => void;
  onToggleAll: (checked: boolean) => void;
}

/**
 * @param props 当前页的记录数、勾选数及排序操作。
 * @returns 仅反映当前页选择范围的复选框与排序列。
 */
export function FileListHeader({
  total,
  selectedCount,
  sortMode,
  onSort,
  onToggleAll,
}: FileListHeaderProps): ReactElement {
  const allSelected = total > 0 && selectedCount === total;
  const Order = sortMode.endsWith("asc") ? ArrowUp : ArrowDown;
  const nameSort = sortMode.startsWith("name");
  const ascending = sortMode.endsWith("asc");

  return (
    <div className="fileColumns fileHeading">
      <label className="checkCell">
        <input
          aria-label="全选当前页"
          type="checkbox"
          disabled={!total}
          ref={(node) => {
            if (node) node.indeterminate = selectedCount > 0 && !allSelected;
          }}
          checked={allSelected}
          onChange={(event) => onToggleAll(event.target.checked)}
        />
      </label>
      <button
        type="button"
        title={nameSort && ascending ? "按文件名降序" : "按文件名升序"}
        onClick={() => onSort(sortMode === "name-asc" ? "name-desc" : "name-asc")}
      >
        文件名{nameSort && <Order />}
      </button>
      <button
        type="button"
        title={!nameSort && !ascending ? "按修改时间升序" : "按修改时间降序"}
        onClick={() => onSort(sortMode === "updated-desc" ? "updated-asc" : "updated-desc")}
      >
        最近修改{!nameSort && <Order />}
      </button>
      <span className="entryKind">类型</span>
      <span className="entrySize">大小</span>
    </div>
  );
}
