import type { FileListItem } from "@shared/contracts/file";
import { Header } from "@/components/layout/Header";
import MobileBatchActionBar from "@/components/layout/mobile/MobileBatchActionBar";
import MobileHeaderActionButton from "@/components/layout/mobile/MobileHeaderActionButton";
import MobileListState from "@/components/layout/mobile/MobileListState";
import MobileSearchHeader from "@/components/layout/mobile/MobileSearchHeader";
import MobileSelectionHeader from "@/components/layout/mobile/MobileSelectionHeader";
import { useMobileListMode } from "@/components/layout/mobile/useMobileListMode";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetRow,
  SheetTitle,
} from "@/components/ui/sheet";
import { activeUploadCountAtom, uploadTasksAtom } from "@/store/atom/uploadTaskAtom";
import { useAtomValue } from "jotai";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FolderInput,
  FolderPlus,
  CloudUpload,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useRef, useState, type ReactElement } from "react";
import type { FileManagerController } from "../../hooks/useFileManagerController";
import { FILE_PAGE_SIZE } from "../../model/file";
import { MobileFileFilterSheet } from "./MobileFileFilterSheet";
import { MobileFileRow } from "./MobileFileRow";

type MobileFileManagerProps = {
  manager: FileManagerController;
};

/**
 * @param props 共享目录状态与操作。
 * @returns 移动端浏览、选择模式和文件操作面板。
 */
export default function MobileFileManager({ manager }: MobileFileManagerProps): ReactElement {
  const activeUploads = useAtomValue(activeUploadCountAtom);
  const hasUploads = useAtomValue(uploadTasksAtom).length > 0;
  const {
    selection,
    filters,
    directory,
    navigation,
    actions,
    access,
    move,
    uploads,
    editing,
    openItem,
  } = manager;
  const [createOpen, setCreateOpen] = useState(false);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const list = useMobileListMode({
    initialSearch: Boolean(filters.search),
    selectedCount: selection.selectedItems.length,
  });

  /**
   * 从长按或菜单进入选择模式，不重复勾选已有目标。
   * @param item 发起多选的文件或目录。
   * @returns 无返回值。
   */
  const enterSelection = (item: FileListItem): void => {
    list.enterSelection();
    if (!selection.selectedIds.includes(item._id)) selection.toggle(item._id, true);
  };

  /**
   * 仅主动取消时清空勾选，批量操作按原业务结果更新选择。
   * @returns 无返回值。
   */
  const cancelSelection = (): void => {
    list.exitSelection();
    selection.clearSelection();
  };

  const parentCrumbIndex = navigation.breadcrumbs.length - 2;
  const canGoUp = parentCrumbIndex >= 0;
  const pageSize = directory.data?.limit ?? FILE_PAGE_SIZE;
  const pageNumber = Math.floor(directory.offset / pageSize) + 1;

  /**
   * 上传后重置文件选择器，允许再次选择相同文件。
   * @param files 系统选择器返回的文件。
   * @returns 无返回值。
   */
  const handleUpload = (files: FileList | null): void => {
    const nextFiles = Array.from(files ?? []);
    if (nextFiles.length > 0) uploads.upload(nextFiles);
    if (uploadInputRef.current) uploadInputRef.current.value = "";
    setCreateOpen(false);
  };

  /**
   * 浏览、搜索和选择共用目录的真实查询状态与文件行。
   * @returns 可见文件或对应反馈，区分空目录与搜索或筛选无结果。
   */
  function renderFiles(): ReactElement | null {
    if (directory.isLoading) {
      return (
        <MobileListState
          status="loading"
          message="正在加载文件"
          rows={list.source === "search" ? 5 : 6}
        />
      );
    }
    if (directory.error) {
      return <MobileListState status="error" message="文件加载失败" onRetry={directory.refetch} />;
    }
    if (!directory.items.length) {
      if (list.source === "search") {
        return filters.search.trim() ? <MobileListState status="empty" message="未找到匹配结果" /> : null;
      }
      if (filters.category !== "all") {
        return (
          <MobileListState
            status="empty"
            message="未找到匹配结果"
            action={
              <Button variant="outline" onClick={filters.clearFilters}>
                清除筛选
              </Button>
            }
          />
        );
      }
      return (
        <MobileListState
          status="empty"
          message="暂无文件"
          icon={FolderPlus}
          iconClassName="bg-[var(--entity-folder-soft)] text-[var(--entity-folder)]"
          action={
            <Button className="h-11" variant="outline" onClick={() => setCreateOpen(true)}>
              新建或上传
            </Button>
          }
        />
      );
    }

    return (
      <ul>
        {directory.items.map((item) => (
          <MobileFileRow
            key={item._id}
            editing={editing.id === item._id}
            item={item}
            selecting={list.mode === "selection"}
            selected={selection.selectedIds.includes(item._id)}
            onCancelRename={() => editing.finish()}
            onDelete={actions.deleteOne}
            onDownload={(target) => void access.download(target)}
            onEnterSelection={enterSelection}
            onMove={(target) => move.show([target])}
            onOpen={openItem}
            onRename={actions.rename}
            onShare={(target) => void access.share(target)}
            onToggleSelection={(target, selected) => selection.toggle(target._id, selected)}
          />
        ))}
      </ul>
    );
  }

  if (list.mode === "selection") {
    return (
      <div className="flex min-h-full flex-col bg-surface">
        <MobileSelectionHeader
          selectedCount={selection.selectedItems.length}
          onCancel={cancelSelection}
          selectAll={{
            checked:
              directory.items.length > 0 &&
              selection.selectedItems.length === directory.items.length,
            onChange: selection.toggleAll,
          }}
        />
        <div className="px-3 pt-2">{renderFiles()}</div>
        <MobileBatchActionBar>
          <Button
            className="h-11"
            icon={<FolderInput />}
            variant="outline"
            onClick={() => move.show(selection.selectedItems)}
          >
            移动
          </Button>
          <Button
            className="h-11 text-[var(--danger-text)] hover:bg-[var(--danger-bg)]"
            icon={<Trash2 />}
            variant="ghost"
            onClick={() => actions.deleteSelected(selection.selectedItems)}
          >
            删除
          </Button>
        </MobileBatchActionBar>
      </div>
    );
  }

  if (list.mode === "search") {
    const hasResults =
      filters.search.trim().length > 0 &&
      !directory.error &&
      !directory.isLoading &&
      directory.items.length > 0;
    return (
      <div className="min-h-full bg-surface pb-[env(safe-area-inset-bottom)]">
        <MobileSearchHeader
          label="搜索文件"
          placeholder="搜索当前目录"
          value={filters.search}
          onChange={filters.setSearch}
          onBack={() => {
            filters.setSearch("");
            list.exitSearch();
          }}
        />
        <div className="px-3 py-2">
          {hasResults && (
            <p className="px-2 py-2 text-xs font-medium text-text-muted">
              搜索结果 · {directory.items.length}
            </p>
          )}
          {renderFiles()}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-surface text-text-primary">
      <input
        ref={uploadInputRef}
        className="hidden"
        multiple
        onChange={(event) => handleUpload(event.target.files)}
        type="file"
      />

      <Header className="border-border-row bg-surface">
        <div className="flex h-full items-center gap-1">
          {canGoUp ? (
            <MobileHeaderActionButton
              label="返回上级目录"
              icon={ArrowLeft}
              onClick={() => navigation.navigateBreadcrumb(parentCrumbIndex)}
            />
          ) : null}
          <h1 className="min-w-0 flex-1 truncate text-[20px] font-semibold leading-7">
            {directory.currentFolderName}
          </h1>
          {hasUploads && (
            <MobileHeaderActionButton
              label="上传任务"
              icon={CloudUpload}
              badge={activeUploads}
              onClick={() => uploads.setOpen(true)}
            />
          )}
          <MobileHeaderActionButton label="搜索文件" icon={Search} onClick={list.enterSearch} />
          <MobileFileFilterSheet filters={filters} />
          <MobileHeaderActionButton
            label="新建或上传"
            icon={Plus}
            tone="primary"
            onClick={() => setCreateOpen(true)}
          />
        </div>
      </Header>

      <div className="px-3 pb-4 pt-2">
        {renderFiles()}

        {(directory.offset > 0 || directory.data?.hasMore) && !directory.isLoading ? (
          <div className="mt-4 flex items-center justify-center gap-3 py-2">
            <MobileHeaderActionButton
              label="上一页"
              icon={ChevronLeft}
              disabled={directory.offset <= 0}
              onClick={() => directory.setOffset(Math.max(0, directory.offset - pageSize))}
            />
            <span className="min-w-12 text-center text-[13px] text-text-muted">
              第 {pageNumber} 页
            </span>
            <MobileHeaderActionButton
              label="下一页"
              icon={ChevronRight}
              disabled={!directory.data?.hasMore}
              onClick={() => directory.setOffset(directory.offset + pageSize)}
            />
          </div>
        ) : null}
      </div>

      <Sheet open={createOpen} onOpenChange={setCreateOpen}>
        <SheetContent showClose>
          <SheetHeader>
            <SheetTitle>新建</SheetTitle>
            <SheetDescription className="sr-only">{directory.currentFolderName}</SheetDescription>
          </SheetHeader>
          <div className="space-y-0.5">
            <SheetRow
              onClick={() => {
                setCreateOpen(false);
                uploadInputRef.current?.click();
              }}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-control bg-[var(--entity-file-soft)] text-[var(--entity-file)]">
                <Upload className="size-[18px]" />
              </span>
              上传文件
            </SheetRow>
            <SheetRow
              onClick={() => {
                setCreateOpen(false);
                void actions.createFolder();
              }}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-control bg-[var(--entity-folder-soft)] text-[var(--entity-folder)]">
                <FolderPlus className="size-[18px]" />
              </span>
              新建文件夹
            </SheetRow>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
