import WorkspaceHeaderSecondaryButton from "@/components/layout/workspace/WorkspaceHeaderSecondaryButton";
import WorkspacePageHeader from "@/components/layout/workspace/WorkspacePageHeader";
import WorkspacePageShell from "@/components/layout/workspace/WorkspacePageShell";
import { FileUploadButton } from "@/components/upload/FileUploadButton";
import UploadListWrapper from "@/components/upload/UploadListWrapper";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useIsMobile } from "@/hooks/useIsMobile";
import { FolderClosed, FolderPlus } from "lucide-react";
import { lazy, Suspense, useRef, type ReactElement } from "react";
import FileList from "./components/FileList";
import FileMoveDialog from "./components/FileMoveDialog";
import FileToolbar from "./components/FileToolbar";
import MobileFileManager from "./components/MobileFileManager";
import { useFileManagerController } from "./hooks/useFileManagerController";
import { createFileShortcuts } from "./shortcuts/fileShortcuts";
import "./style.css";

const FilePreviewModal = lazy(() => import("./components/FilePreviewModal"));

/**
 * @returns 桌面文件工作区或移动端文件视图，共用预览、移动和上传逻辑。
 */
export default function FileManager(): ReactElement {
  useDocumentTitle("文件");
  const manager = useFileManagerController();
  const {
    navigation,
    directory,
    storage,
    filters,
    actions,
    access,
    drag,
    editing,
    move,
    uploads,
    selection,
    run,
    refresh,
  } = manager;
  const isMobile = useIsMobile();
  const picker = useRef<HTMLInputElement>(null);
  /** 页头、传输浮层和空目录共用当前目录的普通文件选择器。 */
  const chooseFiles = (): void => picker.current?.click();

  const bindings = isMobile
    ? undefined
    : createFileShortcuts({
        rows: directory.items,
        selected: selection.selectedItems,
        select: selection.select,
        selectAll: () => selection.toggleAll(true),
        clear: selection.clearSelection,
        run,
        changePreview: (step) => (step < 0 ? access.previewPrev() : access.previewNext()),
        blocked: Boolean(editing.id || access.previewItem || move.open || uploads.open),
      });

  return (
    <>
      {isMobile ? (
        <>
          <MobileFileManager manager={manager} />
          <UploadListWrapper open={uploads.open} onClose={() => uploads.setOpen(false)} />
        </>
      ) : (
        <WorkspacePageShell
          breadcrumbLabel="文件"
          className="filePage"
          contentClassName="fileContent"
        >
          <WorkspacePageHeader
            title="文件"
            icon={<FolderClosed aria-hidden="true" />}
            actions={
              <>
                <WorkspaceHeaderSecondaryButton
                  icon={<FolderPlus />}
                  loading={actions.creating}
                  onClick={() => void actions.createFolder()}
                >
                  新建文件夹
                </WorkspaceHeaderSecondaryButton>
                <FileUploadButton inputRef={picker} variant="primary" onSelect={uploads.upload} />
              </>
            }
          />
          <FileToolbar
            navigation={navigation}
            filters={filters}
            dropZone={drag.dropZone}
            dropTargetId={drag.dropTargetId}
            refreshing={directory.isFetching}
            onRefresh={refresh}
            uploadOpen={uploads.open}
            onUploadOpenChange={uploads.setOpen}
            onUpload={chooseFiles}
          />
          <FileList
            directory={directory}
            storage={storage}
            filters={filters}
            selection={selection}
            editingId={editing.id}
            onFinishEditing={editing.finish}
            onRename={actions.rename}
            creating={actions.creating}
            onCreateFolder={actions.createFolder}
            drag={drag}
            run={run}
            onUpload={chooseFiles}
            {...bindings?.list}
          />
        </WorkspacePageShell>
      )}
      {move.open && (
        <FileMoveDialog
          breadcrumbs={navigation.breadcrumbs}
          onClose={move.close}
          onConfirm={(targetFolderId) => actions.moveItems(move.targets, targetFolderId)}
          targets={move.targets}
        />
      )}
      {access.previewItem && (
        <Suspense fallback={null}>
          <FilePreviewModal
            onClose={access.closePreview}
            onDownload={(item) => void access.download(item)}
            onNext={access.previewNext}
            onPrev={access.previewPrev}
            position={access.previewPosition}
            record={access.previewItem}
            {...bindings?.preview}
          />
        </Suspense>
      )}
    </>
  );
}
