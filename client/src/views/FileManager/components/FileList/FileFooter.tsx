import { Button } from "@/components/ui/button";
import type { ReactElement } from "react";
import type { FileListData, FileListItem } from "@shared/contracts/file";
import type { FileStorage } from "../../hooks/useFileDirectory";
import type { RunFileAction } from "../../types";
import FileBatchBar from "./FileBatchBar";
import FilePagination from "./FilePagination";
import FileQuota from "./FileQuota";

interface FileFooterProps {
  data: FileListData | undefined;
  storage: FileStorage;
  pending: boolean;
  selectedItems: FileListItem[];
  run: RunFileAction;
  onClear: () => void;
  onPageChange: (offset: number) => void;
}

/**
 * @param props 当前查询、配额与选择状态。
 * @returns 固定高度的页脚，选择操作与分页各自保留独立点击区域。
 */
export default function FileFooter({
  data,
  storage,
  pending,
  selectedItems,
  run,
  onClear,
  onPageChange,
}: FileFooterProps): ReactElement {
  const { stats } = storage;
  return (
    <footer className="fileFooter" data-selecting={selectedItems.length > 0}>
      {data && <span>共 {data.total} 项</span>}
      {data && stats && <span className="footerRule" />}
      {stats ? (
        <FileQuota stats={stats} />
      ) : (
        storage.isError && (
          <Button variant="ghost" size="xs" onClick={storage.refetch}>
            重新获取用量
          </Button>
        )
      )}
      {!!selectedItems.length && (
        <FileBatchBar selected={selectedItems} run={run} clear={onClear} />
      )}
      {data && <FilePagination data={data} pending={pending} onChange={onPageChange} />}
    </footer>
  );
}
