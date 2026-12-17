import type { FileListItem } from "@shared/contracts/file";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetRow,
  SheetTitle,
} from "@/components/ui/sheet";
import { FILE_PAGE_SIZE } from "../../model/file";
import { activeUploadCountAtom } from "@/store/atom/uploadTaskAtom";
import type { FileManagerController } from "../../hooks/useFileManagerController";
import { mobileBottomNavHiddenAtom } from "@/store/atom/common";
import { useAtomValue, useSetAtom } from "jotai";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FolderInput,
  FolderPlus,
  ListFilter,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactElement } from "react";
import clsx from "clsx";
import { MobileFileFilterSheet } from "./MobileFileFilterSheet";
import { MobileFileRow } from "./MobileFileRow";

type MobileFileManagerProps = {
  manager: FileManagerController;
};

const HEADER_ACTION_CLASS =
  "grid size-11 shrink-0 place-items-center rounded-control text-text-subtle transition-colors tool-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring [&>svg]:size-5";

/**
 * @param props 共享目录状态与操作。
 * @returns 移动端浏览、选择模式和文件操作面板。
 */
export default function MobileFileManager({ manager }: MobileFileManagerProps): ReactElement {
  const activeUploads = useAtomValue(activeUploadCountAtom);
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
  const [filterOpen, setFilterOpen] = useState(false);
  const [searchMode, setSearchMode] = useState(Boolean(filters.search));
  const [selecting, setSelecting] = useState(false);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const setBottomNavHidden = useSetAtom(mobileBottomNavHiddenAtom);

  useEffect(() => {
    setBottomNavHidden(searchMode || selecting);
    return () => setBottomNavHidden(false);
  }, [searchMode, selecting, setBottomNavHidden]);

  if (selecting && selection.selectedItems.length === 0) setSelecting(false);

  /** 从长按或菜单进入独立的选择模式。 */
  const enterSelection = (item: FileListItem) => {
    setSelecting(true);
    if (!selection.selectedIds.includes(item._id)) selection.toggle(item._id, true);
  };

  /** 退出选择时同步清空选中项。 */
  const leaveSelection = () => {
    setSelecting(false);
    selection.clearSelection();
  };

  const activeFilterCount =
    Number(filters.category !== "all") + Number(filters.sortMode !== "updated-desc");
  const parentCrumbIndex = navigation.breadcrumbs.length - 2;
  const canGoUp = parentCrumbIndex >= 0;
  const pageSize = directory.data?.limit ?? FILE_PAGE_SIZE;
  const pageNumber = Math.floor(directory.offset / pageSize) + 1;

  /** 沿用当前目录的共享上传队列。 */
  const handleUpload = (files: FileList | null) => {
    const nextFiles = Array.from(files ?? []);
    if (nextFiles.length > 0) uploads.upload(nextFiles);
    if (uploadInputRef.current) uploadInputRef.current.value = "";
    setCreateOpen(false);
  };

  /** 搜索和浏览共用文件行与选择状态。 */
  const renderRows = () => (
    <ul>
      {directory.items.map((item) => (
        <MobileFileRow
          key={item._id}
          editing={editing.id === item._id}
          item={item}
          selecting={selecting}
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

  if (selecting) {
    return (
      <div className="min-h-full bg-surface">
        <Header className="border-b border-border-row bg-surface/98">
          <div className="flex h-full items-center justify-between">
            <button
              className="min-h-11 rounded-control px-2 text-[15px] text-text-muted tool-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              onClick={leaveSelection}
              type="button"
            >
              取消
            </button>
            <div className="text-[15px] font-medium text-text-primary">
              已选择 {selection.selectedItems.length} 项
            </div>
            <div className="w-[52px]" aria-hidden="true" />
          </div>
        </Header>
        <main className="px-3 pb-24 pt-2">{renderRows()}</main>
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border-row bg-surface/98 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-lg">
          <div className="mx-auto grid max-w-sm grid-cols-2 gap-2">
            <Button
              className="h-11 rounded-control"
              disabled={selection.selectedItems.length === 0}
              icon={<FolderInput />}
              variant="outline"
              onClick={() => {
                setSelecting(false);
                move.show(selection.selectedItems);
              }}
            >
              移动
            </Button>
            <Button
              className="h-11 rounded-control text-[var(--danger-text)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger-text)]"
              disabled={selection.selectedItems.length === 0}
              icon={<Trash2 />}
              variant="ghost"
              onClick={() => {
                setSelecting(false);
                actions.deleteSelected(selection.selectedItems);
              }}
            >
              删除
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (searchMode) {
    return (
      <div className="min-h-full bg-surface">
        <Header className="border-b border-border-row bg-surface/98">
          <div className="flex h-full items-center gap-1.5">
            <button
              aria-label="退出搜索"
              className={HEADER_ACTION_CLASS}
              onClick={() => {
                filters.setSearch("");
                setSearchMode(false);
              }}
              type="button"
            >
              <ArrowLeft />
            </button>
            <div className="relative min-w-0 flex-1">
              <Input
                autoFocus
                aria-label="搜索文件"
                className="h-10 rounded-control border-transparent bg-bg-hover px-3 pl-3 pr-10 text-[16px] focus-visible:bg-surface"
                placeholder="搜索当前目录"
                value={filters.search}
                onChange={(event) => filters.setSearch(event.target.value)}
              />
              {filters.search ? (
                <button
                  aria-label="清除搜索"
                  className="absolute right-0 top-0 grid size-10 place-items-center rounded-control text-text-subtle tool-feedback"
                  onClick={() => filters.setSearch("")}
                  type="button"
                >
                  <X className="size-[18px]" />
                </button>
              ) : null}
            </div>
          </div>
        </Header>
        <main className="px-3 py-2">
          <div className="px-2 py-2 text-[12px] font-medium text-text-muted">
            {filters.search ? `搜索结果 · ${directory.items.length}` : "输入关键词搜索当前目录"}
          </div>
          {directory.isLoading ? (
            <div className="space-y-1 py-2">
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  className="flex min-h-[68px] items-center gap-3 border-b border-border-row px-2"
                >
                  <div className="size-9 animate-pulse rounded-control bg-[var(--entity-file-soft)]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-1/2 animate-pulse rounded-compact bg-bg-hover" />
                    <div className="h-3 w-1/3 animate-pulse rounded-compact bg-bg-hover" />
                  </div>
                </div>
              ))}
            </div>
          ) : directory.items.length > 0 ? (
            renderRows()
          ) : filters.search ? (
            <div className="py-20 text-center text-[14px] text-text-muted">没有匹配的文件</div>
          ) : null}
        </main>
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

      <Header className="border-b border-border-row bg-surface/98">
        <div className="flex h-full items-center gap-1">
          {canGoUp ? (
            <button
              aria-label="返回上级目录"
              className={HEADER_ACTION_CLASS}
              onClick={() => navigation.navigateBreadcrumb(parentCrumbIndex)}
              type="button"
            >
              <ArrowLeft />
            </button>
          ) : null}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[20px] font-semibold leading-7">
              {directory.currentFolderName}
            </h1>
            {activeUploads > 0 ? (
              <button
                className="tool-feedback rounded-compact text-[11px] text-text-muted"
                onClick={() => uploads.setOpen(true)}
                type="button"
              >
                {activeUploads} 个上传任务
              </button>
            ) : null}
          </div>
          <button
            aria-label="搜索文件"
            className={HEADER_ACTION_CLASS}
            onClick={() => setSearchMode(true)}
            type="button"
          >
            <Search />
          </button>
          <button
            aria-label="筛选与排序"
            className={clsx(HEADER_ACTION_CLASS, "relative")}
            onClick={() => setFilterOpen(true)}
            type="button"
          >
            <ListFilter />
            {activeFilterCount > 0 ? (
              <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-[var(--brand)] px-1 text-[9px] font-semibold leading-4 text-white">
                {activeFilterCount}
              </span>
            ) : null}
          </button>
          <button
            aria-label="新建或上传"
            className={clsx(HEADER_ACTION_CLASS, "text-[var(--brand)]")}
            onClick={() => setCreateOpen(true)}
            type="button"
          >
            <Plus />
          </button>
        </div>
      </Header>

      <main className="px-3 pb-4 pt-2">
        {directory.isLoading ? (
          <div className="space-y-1 py-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="flex min-h-[68px] items-center gap-3 border-b border-border-row px-2"
              >
                <div className="size-9 animate-pulse rounded-control bg-[var(--entity-file-soft)]" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/2 animate-pulse rounded-compact bg-bg-hover" />
                  <div className="h-3 w-1/3 animate-pulse rounded-compact bg-bg-hover" />
                </div>
              </div>
            ))}
          </div>
        ) : directory.error ? (
          <div className="grid min-h-[260px] place-items-center text-center">
            <div>
              <p className="text-[14px] text-text-muted">文件加载失败</p>
              <Button
                className="mt-3 h-10 rounded-control"
                variant="outline"
                onClick={directory.refetch}
              >
                重试
              </Button>
            </div>
          </div>
        ) : directory.items.length > 0 ? (
          renderRows()
        ) : (
          <div className="grid min-h-[260px] place-items-center text-center">
            <div className="flex flex-col items-center">
              <span className="grid size-12 place-items-center rounded-control bg-[var(--entity-folder-soft)] text-[var(--entity-folder)]">
                <FolderPlus className="size-6" />
              </span>
              <p className="mt-3 text-[14px] text-text-muted">当前目录暂无文件</p>
              <Button
                className="mt-3 h-10 rounded-control"
                variant="outline"
                onClick={() => setCreateOpen(true)}
              >
                新建或上传
              </Button>
            </div>
          </div>
        )}

        {(directory.offset > 0 || directory.data?.hasMore) && !directory.isLoading ? (
          <div className="mt-4 flex items-center justify-center gap-3 py-2">
            <button
              aria-label="上一页"
              className="grid size-10 place-items-center rounded-control text-text-muted transition-colors tool-feedback disabled:opacity-35"
              disabled={directory.offset <= 0}
              onClick={() => directory.setOffset(Math.max(0, directory.offset - pageSize))}
              type="button"
            >
              <ChevronLeft className="size-[18px]" />
            </button>
            <span className="min-w-12 text-center text-[13px] text-text-muted">
              第 {pageNumber} 页
            </span>
            <button
              aria-label="下一页"
              className="grid size-10 place-items-center rounded-control text-text-muted transition-colors tool-feedback disabled:opacity-35"
              disabled={!directory.data?.hasMore}
              onClick={() => directory.setOffset(directory.offset + pageSize)}
              type="button"
            >
              <ChevronRight className="size-[18px]" />
            </button>
          </div>
        ) : null}
      </main>

      <Sheet open={createOpen} onOpenChange={setCreateOpen}>
        <SheetContent showClose>
          <SheetHeader>
            <SheetTitle>新建</SheetTitle>
            <SheetDescription>在当前目录创建内容。</SheetDescription>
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
              <span>
                <span className="block">上传文件</span>
                <span className="block text-[12px] text-text-muted">选择一个或多个本地文件</span>
              </span>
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
              <span>
                <span className="block">新建文件夹</span>
                <span className="block text-[12px] text-text-muted">创建后直接重命名</span>
              </span>
            </SheetRow>
          </div>
        </SheetContent>
      </Sheet>

      <MobileFileFilterSheet
        category={filters.category}
        open={filterOpen}
        sortMode={filters.sortMode}
        onCategoryChange={filters.setCategory}
        onOpenChange={setFilterOpen}
        onSortModeChange={filters.setSortMode}
      />
    </div>
  );
}
