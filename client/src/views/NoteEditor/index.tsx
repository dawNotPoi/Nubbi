import { requireSession } from "@/lib/auth/auth-navigation";
import TiptapEditor from "@/components/editor/TiptapEditor";
import HeadingToc from "./components/HeadingToc";
import { Header } from "@/components/layout/Header";
import MobileHeaderActionButton from "@/components/layout/mobile/MobileHeaderActionButton";
import { useMobileReturnTo } from "@/components/layout/mobile/useMobileReturnTo";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useRecycleNotes } from "@/hooks/useRecycleNotes";
import type { Editor } from "@tiptap/react";
import { useNoteEditorDraft } from "./hooks/useNoteEditorDraft";
import { useNotePublication } from "./hooks/useNotePublication";
import { useNoteTagSelection } from "./hooks/useNoteTagSelection";
import { useNoteDocument } from "./hooks/useNoteDocument";
import SaveIndicator from "./components/SaveIndicator";
import NoteSkeleton from "./components/NoteSkeleton";
import { routes } from "@/utils/routes";
import SaveConflictNotice from "./components/SaveConflictNotice";
import NotePublishControl from "./components/NotePublishControl";
import { toast } from "@/components/ui/toast";
import { ArrowLeft } from "lucide-react";
import { useState, type ReactElement } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "./style.css";
import MobileNoteDetailSheet from "./components/MobileNoteDetailSheet";
import NoteBreadcrumb from "./components/NoteBreadcrumb";
import NoteDocument from "@/components/note/NoteDocument";
import { NOTE_EDITOR_ADAPTER } from "@/components/note/noteEditorAdapter";

const DEFAULT_TITLE = "未命名文档";

/**
 * @returns 正文、目录和版本冲突提示，草稿就绪前显示文档占位。
 */
export default function NoteEditor(): ReactElement {
  const { Id: noteId } = useParams();
  const ownerId = requireSession().user.id;
  const { pendingTags, saveTags } = useNoteTagSelection(ownerId, noteId);
  const navigate = useNavigate();
  const returnTo = useMobileReturnTo(routes.noteLib);
  const recycle = useRecycleNotes(noteId ?? "");
  const { data, isLoading, ancestors, publicationCheck } = useNoteDocument(ownerId, noteId ?? "");
  const {
    canApplyExternalContent,
    loadRemoteAfterBackup,
    isContentReady,
    content,
    headerTitle,
    saveStatus,
    setContent,
    setTitle,
    title,
    updateProperties,
  } = useNoteEditorDraft({
    data,
    defaultTitle: DEFAULT_TITLE,
    noteId,
  });
  const publication = useNotePublication(
    data,
    pendingTags === undefined ? saveStatus : "saving",
    publicationCheck,
  );
  const [coverEditorOpen, setCoverEditorOpen] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const isMobile = useIsMobile();
  const [editor, setEditor] = useState<Editor | null>(null);

  const [actionsNoteId, setActionsNoteId] = useState(noteId);
  if (actionsNoteId !== noteId) {
    setActionsNoteId(noteId);
    setCoverEditorOpen(false);
    setTagsOpen(false);
    setEditor(null);
  }

  if (!noteId || isLoading || !data || !isContentReady) return <NoteSkeleton />;
  const note = pendingTags ? { ...data, tags: pendingTags } : data;
  const outline =
    editor && !editor.isDestroyed ? <HeadingToc editor={editor} isMobile={isMobile} /> : null;

  /**
   * 确认框显示当前标题和级联范围。仅在原会话成功移入后替换失效的详情地址。
   * @returns 无返回值。
   */
  function confirmRecycle(): void {
    recycle({
      roots: [note],
      description: `「${headerTitle}」${note.hasChildren ? "及其所有子笔记" : ""}`,
      onSuccess: () => {
        toast.success("已移入回收站");
        void navigate(returnTo, { replace: true });
      },
    });
  }

  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden">
      <Header className="border-b border-border-row bg-surface md:bg-canvas/95">
        {isMobile ? (
          <div className="flex h-full min-w-0 items-center gap-1">
            <MobileHeaderActionButton
              label="返回"
              icon={ArrowLeft}
              onClick={() => navigate(returnTo)}
            />
            <div className="min-w-0 flex-1 truncate text-[15px] font-medium text-text-primary">
              {headerTitle}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <SaveIndicator compact status={saveStatus} />
              {outline}
              <MobileNoteDetailSheet
                key={noteId}
                note={note}
                publication={publication}
                title={headerTitle}
                saving={saveStatus === "saving" || pendingTags !== undefined}
                onUpdate={updateProperties}
                onEditCover={() => setCoverEditorOpen(true)}
                onManageTags={() => setTagsOpen(true)}
                onRecycle={confirmRecycle}
              />
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 items-center justify-between gap-4 px-2">
            <NoteBreadcrumb ancestors={ancestors} current={{ _id: noteId, title: headerTitle }} />
            <div className="flex shrink-0 items-center gap-3">
              <NotePublishControl key={noteId} publication={publication} />
              <SaveIndicator status={saveStatus} />
            </div>
          </div>
        )}
      </Header>
      {saveStatus === "conflict" && (
        <SaveConflictNotice content={content} loadRemoteAfterBackup={loadRemoteAfterBackup} />
      )}

      <main className="min-h-0 flex-1 overflow-hidden max-md:bg-surface">
        <NoteDocument
          key={noteId}
          editor={editor}
          data={note}
          title={title}
          onTitleChange={setTitle}
          onUpdate={(properties) => {
            if (properties.tags !== undefined) saveTags(properties.tags);
            if (properties.cover !== undefined) updateProperties({ cover: properties.cover });
          }}
          tagsOpen={tagsOpen}
          onTagsOpenChange={setTagsOpen}
          coverEditorOpen={coverEditorOpen}
          onCoverEditorOpenChange={setCoverEditorOpen}
          outline={isMobile ? null : outline}
        >
          <TiptapEditor
            {...NOTE_EDITOR_ADAPTER}
            canApplyExternalContent={canApplyExternalContent}
            onChange={setContent}
            onEditorReady={setEditor}
            serverValue={content}
          />
        </NoteDocument>
      </main>
    </div>
  );
}
