import { Button } from "@/components/ui/button";
import type { ReactElement } from "react";
import type { FileManagerController } from "../../hooks/useFileManagerController";
import FileBatchBar from "./FileBatchBar";
import FilePagination from "./FilePagination";
import FileQuota from "./FileQuota";

/**
 * @param props 当前查询、配额与选择状态。
 * @returns 固定高度的页脚，选择操作与分页各自保留独立点击区域。
 */
export default function FileFooter({ manager }: { manager: FileManagerController }): ReactElement {
  const { data, stats, statsQuery, query, selectedItems } = manager;
  return <footer className="fileFooter" data-selecting={selectedItems.length > 0}>
    {data && <span>共 {data.total} 项</span>}
    {data && stats && <span className="footerRule" />}
    {stats ? <FileQuota stats={stats} /> : statsQuery.isError &&
      <Button variant="ghost" size="xs" onClick={() => void statsQuery.refetch()}>重新获取用量</Button>}
    {!!selectedItems.length && <FileBatchBar selected={selectedItems} run={manager.run} clear={manager.clearSelection} />}
    {data && <FilePagination data={data} pending={query.isFetching} onChange={manager.setOffset} />}
  </footer>;
}
