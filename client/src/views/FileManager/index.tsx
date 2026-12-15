import {
  WorkspaceHeaderSecondaryButton,
  WorkspacePageHeader,
  WorkspacePageShell,
} from "@/components/layout/workspace-page";
import { FileUploadButton } from "@/components/upload/FileUploadButton";
import UploadListWrapper from "@/components/upload/UploadListWrapper";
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

/** @returns 桌面文件工作区或移动端文件视图，共用预览、移动和上传逻辑。 */
export default function FileManager(): ReactElement {
  const manager = useFileManagerController();
  const isMobile = useIsMobile();
  const picker = useRef<HTMLInputElement>(null);
  /** 页头、传输浮层和空目录共用当前目录的普通文件选择器。 */
  const chooseFiles = (): void => picker.current?.click();

  const bindings = isMobile ? undefined : createFileShortcuts({
    rows: manager.items,
    selected: manager.selectedItems,
    select: manager.select,
    selectAll: () => manager.toggleAll(true),
    clear: manager.clearSelection,
    run: manager.run,
    changePreview: (step) => step < 0 ? manager.previewPrev() : manager.previewNext(),
    blocked: Boolean(manager.editingId || manager.previewItem || manager.moveOpen || manager.uploadOpen),
  });

  return <>
    {isMobile ? <>
      <MobileFileManager manager={manager} />
      <UploadListWrapper open={manager.uploadOpen} onClose={() => manager.setUploadOpen(false)} />
    </> : (
      <WorkspacePageShell breadcrumbLabel="文件" className="filePage" contentClassName="fileContent">
        <WorkspacePageHeader title="文件" icon={<FolderClosed aria-hidden="true" />} actions={<>
          <WorkspaceHeaderSecondaryButton icon={<FolderPlus />} loading={manager.creating}
            onClick={() => void manager.createFolder()}>新建文件夹</WorkspaceHeaderSecondaryButton>
          <FileUploadButton inputRef={picker} variant="primary" onSelect={manager.upload} />
        </>} />
        <FileToolbar manager={manager} onUpload={chooseFiles} />
        <FileList manager={manager} onUpload={chooseFiles} {...bindings?.list} />
      </WorkspacePageShell>
    )}
    {manager.moveOpen && <FileMoveDialog
      breadcrumbs={manager.breadcrumbs}
      onClose={() => manager.setMoveOpen(false)}
      onConfirm={manager.moveTo}
      targets={manager.moveTargets}
    />}
    {manager.previewItem && <Suspense fallback={null}>
      <FilePreviewModal
        onClose={() => manager.setPreviewItem(null)}
        onDownload={(item) => void manager.download(item)}
        onNext={manager.previewNext}
        onPrev={manager.previewPrev}
        position={manager.previewPosition}
        record={manager.previewItem}
        {...bindings?.preview}
      />
    </Suspense>}
  </>;
}
