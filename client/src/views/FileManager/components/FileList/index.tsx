import { Button } from "@/components/ui/button";
import { FileSearch, FolderOpen, Upload } from "lucide-react";
import type { ReactElement } from "react";
import type { FileDirectory, FileStorage, FileFilters } from "../../hooks/useFileDirectory";
import type { FileDrag } from "../../hooks/useFileDrag";
import type { FileSelection } from "../../hooks/useFileSelection";
import type { FileManagerActions } from "../../hooks/useFileManagerActions";
import { FileListHeader } from "./FileListHeader";
import type { ListBindings, RunFileAction } from "../../types";
import FileFooter from "./FileFooter";
import { FileListSkeleton } from "./FileListSkeleton";
import FileRow from "./FileRow";
import "./style.css";

interface FileListProps extends ListBindings {
  directory: FileDirectory;
  storage: FileStorage;
  filters: FileFilters;
  selection: FileSelection;
  drag: FileDrag;
  editingId: string | null;
  onFinishEditing: (id: string) => void;
  onRename: FileManagerActions["rename"];
  creating: boolean;
  onCreateFolder: FileManagerActions["createFolder"];
  run: RunFileAction;
  onUpload: () => void;
}

/**
 * 保留固定列头，表头复选框只反映当前页。批量操作不挤压列表高度。
 * @param props 当前目录、上传选择器及可选的局部事件。
 * @returns 列表、目录空态和页脚。
 */
export default function FileList({
  directory,
  storage,
  filters,
  selection,
  drag,
  editingId,
  onFinishEditing,
  onRename,
  creating,
  onCreateFolder,
  run,
  onUpload,
  onKeyDown,
  hints,
}: FileListProps): ReactElement {
  const { items, parentId, currentFolderName } = directory;
  const { selectedItems, clearSelection } = selection;
  const selectedIds = new Set(selection.selectedIds);
  const filtered = !!filters.search.trim() || filters.category !== "all";
  const currentId = parentId ?? null;

  return (
    <>
      <section
        className="fileDirectory"
        aria-label="文件列表"
        aria-busy={directory.isFetching}
        data-selected={!!selectedItems.length}
        {...drag.dropZone(currentId, currentFolderName)}
      >
        <FileListHeader
          total={items.length}
          selectedCount={selectedItems.length}
          sortMode={filters.sortMode}
          onSort={filters.setSortMode}
          onToggleAll={selection.toggleAll}
        />
        {directory.isLoading ? (
          <FileListSkeleton />
        ) : directory.error ? (
          <div className="workspace-page__empty" role="alert">
            <p>{directory.error}</p>
            <Button variant="outline" onClick={directory.refetch}>
              重试
            </Button>
          </div>
        ) : items.length ? (
          <ul
            key={directory.scope}
            aria-label="文件列表内容"
            className="fileRows"
            tabIndex={0}
            onKeyDown={onKeyDown}
            onClick={(event) => {
              if (event.target === event.currentTarget) clearSelection();
            }}
          >
            {items.map((item) => {
              const id = item._id;
              const selected = selectedIds.has(id);
              const targets = selected && selectedItems.length > 1 ? selectedItems : [item];
              return (
                <FileRow
                  key={id}
                  item={item}
                  selected={selected}
                  targets={targets}
                  editing={editingId === id}
                  search={filters.search}
                  hints={hints}
                  drag={drag}
                  run={run}
                  onSelect={(modifiers) => selection.select(id, modifiers)}
                  onRename={(name) => onRename(item, name)}
                  onFinishEditing={() => onFinishEditing(id)}
                />
              );
            })}
          </ul>
        ) : (
          <div className="workspace-page__empty" role="status">
            {filtered ? <FileSearch aria-hidden="true" /> : <FolderOpen aria-hidden="true" />}
            <p>{filtered ? "未找到匹配结果" : "暂无文件"}</p>
            {filtered ? (
              <Button variant="outline" onClick={filters.clearFilters}>
                清除筛选
              </Button>
            ) : (
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="outline" loading={creating} onClick={() => void onCreateFolder()}>
                  新建文件夹
                </Button>
                <Button variant="primary" onClick={onUpload}>
                  上传文件
                </Button>
              </div>
            )}
          </div>
        )}
        {drag.dropTargetId === currentId && !drag.draggingItems && (
          <div className="uploadTarget">
            <Upload />
            <span>松开后上传到「{currentFolderName}」</span>
          </div>
        )}
      </section>
      <FileFooter
        data={directory.data}
        storage={storage}
        pending={directory.isFetching}
        selectedItems={selectedItems}
        run={run}
        onClear={clearSelection}
        onPageChange={directory.setOffset}
      />
    </>
  );
}
