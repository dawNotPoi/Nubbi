import { Button } from "@/components/ui/button";
import { ArrowDown, ArrowUp, FileSearch, FolderOpen, Upload } from "lucide-react";
import type { ReactElement } from "react";
import type { FileManagerController } from "../../hooks/useFileManagerController";
import type { ListBindings } from "../../types";
import FileFooter from "./FileFooter";
import { FileListSkeleton } from "./FileListSkeleton";
import FileRow from "./FileRow";
import "./style.css";

interface FileListProps extends ListBindings {
  manager: FileManagerController;
  onUpload: () => void;
}

/**
 * 保留固定列头，表头复选框只反映当前页。批量操作不挤压列表高度。
 * @param props 当前目录、上传选择器及可选的局部事件。
 * @returns 列表、目录空态和页脚。
 */
export default function FileList({ manager, onUpload, onKeyDown, hints }: FileListProps): ReactElement {
  const { items, selectedItems, sortMode, query, parentId, currentFolderName } = manager;
  const allSelected = !!items.length && selectedItems.length === items.length;
  const filtered = !!manager.search.trim() || manager.category !== "all";
  const Order = sortMode.endsWith("asc") ? ArrowUp : ArrowDown;
  const nameSort = sortMode.startsWith("name");
  const ascending = sortMode.endsWith("asc");
  const currentId = parentId ?? null;

  return <>
    <section className="fileDirectory" aria-label="文件列表" aria-busy={query.isFetching}
      data-selected={!!selectedItems.length} {...manager.dropZone(currentId, currentFolderName)}>
      <div className="fileColumns fileHeading">
        <label className="checkCell">
          <input aria-label="全选当前页" type="checkbox" disabled={!items.length}
            ref={(node) => { if (node) node.indeterminate = !!selectedItems.length && !allSelected; }}
            checked={allSelected} onChange={(event) => manager.toggleAll(event.target.checked)} />
        </label>
        <button type="button" title={nameSort && ascending ? "按文件名降序" : "按文件名升序"}
          onClick={() => manager.setSortMode(sortMode === "name-asc" ? "name-desc" : "name-asc")}>
          文件名{nameSort && <Order />}</button>
        <button type="button" title={!nameSort && !ascending ? "按修改时间升序" : "按修改时间降序"}
          onClick={() => manager.setSortMode(sortMode === "updated-desc" ? "updated-asc" : "updated-desc")}>
          最近修改{!nameSort && <Order />}</button>
        <span className="entryKind">类型</span><span className="entrySize">大小</span>
      </div>
      {query.isLoading ? <FileListSkeleton /> : query.isError ? (
        <div className="emptyDirectory" role="alert">
          <p>{query.error.message || "文件列表加载失败"}</p>
          <Button variant="outline" onClick={() => void query.refetch()}>重新加载</Button>
        </div>
      ) : items.length ? (
        <ul key={manager.scope} aria-label="文件列表内容" className="fileRows" tabIndex={0} onKeyDown={onKeyDown}
          onClick={(event) => { if (event.target === event.currentTarget) manager.clearSelection(); }}>
          {items.map((item) => <FileRow key={item._id} item={item} manager={manager} hints={hints} />)}
        </ul>
      ) : (
        <div className="emptyDirectory">
          {filtered ? <FileSearch /> : <FolderOpen />}
          <p>{filtered ? "没有匹配的文件" : "当前文件夹为空"}</p>
          {filtered ? <Button variant="outline" onClick={manager.clearFilters}>清除筛选</Button> :
            <div>
              <Button variant="outline" loading={manager.creating} onClick={() => void manager.createFolder()}>新建文件夹</Button>
              <Button variant="primary" onClick={onUpload}>上传文件</Button>
            </div>}
        </div>
      )}
      {manager.dropTargetId === currentId && !manager.draggingItems && (
        <div className="uploadTarget"><Upload /><span>松开后上传到「{currentFolderName}」</span></div>
      )}
    </section>
    <FileFooter manager={manager} />
  </>;
}
