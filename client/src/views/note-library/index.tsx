import {
  WorkspacePageHeader,
  WorkspacePageShell,
} from "@/components/layout/workspace-page";
import { MarkdownImportButton } from "./components/MarkdownImportButton";
import { LibraryTagManager } from "./components/LibraryTagManager";
import { MobileNoteLibrary } from "./components/MobileNoteLibrary";
import { NoteLibraryTable } from "./components/NoteLibraryTable";
import { NoteLibraryToolbar } from "./components/NoteLibraryToolbar";
import { NoteTargetPickerOverlay } from "./components/NoteTargetPickerOverlay";
import { useNoteLibraryController } from "./hooks/useNoteLibraryController";
import { useIsMobile } from "@/hooks/useIsMobile";
import { Button } from "@/components/ui/button";
import { NotebookPen, Plus } from "lucide-react";
import type { ReactElement } from "react";
import "./library.css";

/** @returns 桌面笔记目录或手机笔记工作区。 */
export default function NoteLibrary(): ReactElement {
  const library = useNoteLibraryController();
  const isMobile = useIsMobile();
  const tagManager = <LibraryTagManager key={library.owner} disabled={!library.owner} compact={isMobile}
    onDelete={names => library.setTagsFilter(current => current.filter(value => !names.includes(value)))} />;

  const moveOverlay = (
    <NoteTargetPickerOverlay
      allNotes={library.allNotes}
      blockedIds={library.blockedMoveTargetIds}
      disabled={library.moving}
      emptyMessage="暂无可移动的位置"
      open={library.moveOpen}
      targets={library.moveTargets}
      onCancel={library.closeMoveModal}
      onSelect={library.moveToTarget}
    />
  );

  if (isMobile) {
    return (
      <>
        {library.contextHolder}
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
      topSlot={library.contextHolder}
    >
      <section>
        <WorkspacePageHeader
          icon={<NotebookPen aria-hidden="true" />}
          title="笔记"
          secondaryVariant="outline"
          actions={
            <>
              {tagManager}
              <MarkdownImportButton
                disabled={!library.owner}
                importing={library.importingMarkdown}
                onImport={(files) => void library.importMarkdownFiles(files)}
              />
              <Button
                className="h-9 rounded-control px-4 font-medium"
                icon={<Plus />}
                onClick={() => void library.createRootNote()}
                variant="primary"
                size="lg"
              >
                新建笔记
              </Button>
            </>
          }
        />

        <NoteLibraryToolbar
          availableTags={library.availableTags}
          filterText={library.filterText}
          publishedFilter={library.publishedFilter}
          sortMode={library.sortMode}
          statusFilter={library.statusFilter}
          tagsFilter={library.tagsFilter}
          onFilterTextChange={library.setFilterText}
          onPublishedFilterChange={library.setPublishedFilter}
          onSortModeChange={library.setSortMode}
          onStatusFilterChange={library.setStatusFilter}
          onTagsFilterChange={library.setTagsFilter}
        />
      </section>

      <NoteLibraryTable
        allVisibleSelected={library.allVisibleSelected}
        hasFilters={library.hasFilters}
        onClearFilters={library.clearFilters}
        isError={library.isError}
        isLoading={library.isLoading}
        moving={library.moving}
        owner={library.owner}
        partiallyVisibleSelected={library.partiallyVisibleSelected}
        rows={library.libraryRows}
        selectedIds={library.selectedIds}
        selectedNotes={library.selectedNotes}
        visibleIds={library.visibleIds}
        viewMode={library.viewMode}
        onClearSelection={library.clearSelection}
        onCreate={() => void library.createRootNote()}
        onDelete={library.confirmDelete}
        onMove={library.openMoveModal}
        onOpen={library.openNote}
        onRename={library.renameNote}
        onRevealInTree={library.revealInTree}
        onRetry={() => void library.refetch()}
        onToggle={library.toggleSelected}
        onToggleAll={library.toggleAllVisible}
        onToggleExpand={library.toggleLibraryNodeExpanded}
      />

      {moveOverlay}
    </WorkspacePageShell>
  );
}
