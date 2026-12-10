import {
  WorkspaceHeaderSecondaryButton,
  WorkspacePageHeader,
  WorkspacePageShell,
} from "@/components/layout/workspace-page";
import UploadListWrapper from "@/components/upload/UploadListWrapper";
import { FileList } from "./components/FileList";
import { FileMoveDialog } from "./components/FileMoveDialog";
import { FilePagination } from "./components/FilePagination";
import { FileToolbar } from "./components/FileToolbar";
import { FileUploadButton } from "@/components/upload/FileUploadButton";
import { MobileFileManager } from "./components/MobileFileManager";
import { useFileManagerController } from "./hooks/useFileManagerController";
import { useIsMobile } from "@/hooks/useIsMobile";
import { FolderClosed, FolderPlus } from "lucide-react";
import { lazy, Suspense, type ReactElement } from "react";

const FilePreviewModal = lazy(() => import("./components/FilePreviewModal"));

/** @returns 统一桌面工作区容器的文件管理页或移动端文件视图。 */
export default function FileManager(): ReactElement {
  const manager = useFileManagerController();
  const isMobile = useIsMobile();
  const data = manager.data;
  const hasFilters = Boolean(manager.search) || manager.category !== "all";

  const sharedOverlays = (
    <>
      <FileMoveDialog
        breadcrumbs={manager.breadcrumbs}
        onClose={() => manager.setMoveOpen(false)}
        onConfirm={manager.moveTo}
        open={manager.moveOpen}
        targets={manager.moveTargets}
      />
      <UploadListWrapper
        onClose={() => manager.setUploadOpen(false)}
        open={manager.uploadOpen}
      />
      {manager.previewItem ? (
        <Suspense fallback={null}>
          <FilePreviewModal
            onClose={() => manager.setPreviewItem(null)}
            onDownload={(item) => void manager.download(item)}
            onNext={manager.previewNext}
            onPrev={manager.previewPrev}
            open
            position={manager.previewPosition}
            record={manager.previewItem}
          />
        </Suspense>
      ) : null}
    </>
  );

  if (isMobile) {
    return (
      <>
        <MobileFileManager manager={manager} />
        {sharedOverlays}
      </>
    );
  }

  return (
    <WorkspacePageShell
      breadcrumbLabel="文件"
      topSlot={manager.contextHolders}
    >
      <section>
        <WorkspacePageHeader
          icon={<FolderClosed aria-hidden="true" />}
          title="文件"
          secondaryVariant="outline"
          actions={
            <>
              <WorkspaceHeaderSecondaryButton
                icon={<FolderPlus aria-hidden="true" />}
                loading={manager.creating}
                onClick={() => void manager.createFolder()}
              >
                新建文件夹
              </WorkspaceHeaderSecondaryButton>
              <FileUploadButton
                onSelect={manager.upload}
                variant="primary"
              />
            </>
          }
        />

        <FileToolbar
          activeUploads={manager.activeUploads}
          breadcrumbs={manager.breadcrumbs}
          category={manager.category}
          dragging={Boolean(manager.draggingItems)}
          refreshing={manager.query.isFetching}
          search={manager.search}
          sortMode={manager.sortMode}
          onBreadcrumb={manager.navigateBreadcrumb}
          onCategoryChange={manager.setCategory}
          onDropFiles={manager.uploadTo}
          onDropItems={(item) => void manager.dropItemsOnFolder(item._id)}
          onRefresh={() => void manager.query.refetch()}
          onSearchChange={manager.setSearch}
          onSortChange={manager.setSortMode}
          onTransferOpen={() => manager.setUploadOpen(true)}
        />
      </section>

      <div className="min-h-0 flex-1">
        <FileList
          draggingItems={manager.draggingItems}
          editingId={manager.editingId}
          emptyDescription={hasFilters ? "没有匹配的文件" : "当前目录暂无文件"}
          error={manager.query.isError}
          folderId={manager.parentId ?? null}
          folderName={manager.currentFolderName}
          hasFilters={hasFilters}
          items={manager.items}
          loading={manager.query.isLoading}
          pending={manager.query.isPlaceholderData}
          query={manager.search}
          selectedIds={manager.selectedIds}
          sortMode={manager.sortMode}
          onCancelRename={() => manager.setEditingId(null)}
          onClearFilters={() => {
            manager.setSearch("");
            manager.setCategory("all");
          }}
          onClearSelection={manager.clearSelection}
          onCreate={() => void manager.createFolder()}
          onDelete={manager.deleteOne}
          onDeleteSelected={manager.deleteSelected}
          onDownload={(item) => void manager.download(item)}
          onDropFiles={manager.uploadTo}
          onDropItems={(targetFolderId) => void manager.dropItemsOnFolder(targetFolderId)}
          onEndItemDrag={manager.endItemDrag}
          onMove={(item) => manager.openMove([item])}
          onMoveSelected={() => manager.openMove(manager.selectedItems)}
          onOpen={manager.openItem}
          onRename={manager.rename}
          onRetry={() => void manager.query.refetch()}
          onSelect={manager.select}
          onShare={(item) => void manager.share(item)}
          onSortChange={manager.setSortMode}
          onStartItemDrag={manager.startItemDrag}
          onToggle={manager.toggle}
          onToggleAll={manager.toggleAll}
          onUpload={manager.upload}
        />
      </div>

      <div className="shrink-0">
        <FilePagination
          count={data?.count ?? manager.items.length}
          hasMore={data?.hasMore ?? false}
          limit={data?.limit ?? 20}
          offset={manager.offset}
          pending={manager.query.isPlaceholderData}
          total={data?.total ?? 0}
          onChange={manager.setOffset}
        />
      </div>

      {sharedOverlays}
    </WorkspacePageShell>
  );
}
