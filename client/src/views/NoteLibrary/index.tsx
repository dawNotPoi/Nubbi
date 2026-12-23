import WorkspacePageHeader from "@/components/layout/workspace/WorkspacePageHeader";
import WorkspacePageShell from "@/components/layout/workspace/WorkspacePageShell";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/useIsMobile";
import { routes } from "@/utils/routes";
import { NotebookPen, SquarePen } from "lucide-react";
import { type ReactElement } from "react";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { Navigate, useSearchParams } from "react-router-dom";
import LibraryTagManager from "./components/LibraryTagManager";
import { MarkdownImportButton } from "./components/MarkdownImportButton";
import MobileNoteLibrary from "./components/MobileNoteLibrary";
import NoteLibraryList from "./components/NoteLibraryList";
import NoteLibraryToolbar from "./components/NoteLibraryToolbar";
import { NoteTargetPickerOverlay } from "./components/NoteTargetPickerOverlay";
import NoteTrash from "./components/NoteTrash";
import { useNoteLibraryController } from "./hooks/useNoteLibraryController";
import "./style.css";

/**
 * 旧回收站链接在桌面回到笔记库的面板，原独立页面无需加载全部正常笔记。
 * @param props 是否从回收站旧路由进入。
 * @returns 笔记工作区、原有独立页面或桌面链接跳转。
 */
export default function NoteLibrary({
  trashRoute = false,
}: {
  trashRoute?: boolean;
}): ReactElement {
  const isMobile = useIsMobile();
  const [params] = useSearchParams();
  const trash = trashRoute || params.get("trash") === "1";
  useDocumentTitle(trash ? "回收站" : "笔记");
  if (trashRoute) {
    return isMobile ? <NoteTrash standalone /> : <Navigate to={routes.noteLibraryTrash} replace />;
  }
  return <LibraryWorkspace isMobile={isMobile} />;
}

/** 在同一控制器上保留搜索、移动与标签管理的状态。 */
function LibraryWorkspace({ isMobile }: { isMobile: boolean }): ReactElement {
  const library = useNoteLibraryController(isMobile);
  const { owner, actions, filters, move, markdownImport, selection, directory } = library;
  const tagManager = (
    <LibraryTagManager
      key={owner}
      disabled={!owner}
      compact={isMobile}
      onDelete={filters.removeTags}
    />
  );
  const moveOverlay = (
    <NoteTargetPickerOverlay
      allNotes={library.allNotes}
      blockedIds={move.blockedIds}
      disabled={move.moving}
      open={move.isOpen}
      targets={move.targets}
      onCancel={move.close}
      onSelect={move.moveTo}
    />
  );

  if (isMobile) {
    return (
      <>
        <MobileNoteLibrary library={library} tagManager={tagManager} />
        {moveOverlay}
      </>
    );
  }

  return (
    <WorkspacePageShell
      breadcrumbLabel="笔记"
      className="note-library"
      contentClassName="note-library__content"
    >
      <WorkspacePageHeader
        icon={<NotebookPen aria-hidden="true" />}
        title="笔记"
        secondaryVariant="ghost"
        actions={
          <>
            {tagManager}
            <MarkdownImportButton
              disabled={!owner}
              importing={markdownImport.importingMarkdown}
              onImport={(files) => void markdownImport.importMarkdownFiles(files)}
            />
            <span className="note-library__divider" aria-hidden="true" />
            <Button
              icon={<SquarePen aria-hidden="true" />}
              disabled={!actions.canCreate}
              loading={actions.creating}
              onClick={() => void actions.createAndOpen()}
              variant="primary"
              size="lg"
            >
              新建笔记
            </Button>
          </>
        }
      />
      <NoteLibraryToolbar
        filters={filters}
        onClearSelection={selection.selectedIds.size ? selection.clearSelection : undefined}
      />
      <NoteLibraryList
        directory={directory}
        selection={selection}
        actions={actions}
        moving={move.moving}
        onMove={move.open}
      />
      {moveOverlay}
    </WorkspacePageShell>
  );
}
