import { requireSession } from "@/lib/auth/auth-navigation";
import TiptapEditor from "@/components/editor/TiptapEditor";
import HeadingToc from "./components/HeadingToc";
import { Header } from "@/components/layout/Header";
import { useIsMobile } from "@/hooks/useIsMobile";
import type { Editor } from "@tiptap/react";
import { useNoteEditorDraft } from "./hooks/useNoteEditorDraft";
import { useNoteTagSelection } from "./hooks/useNoteTagSelection";
import { useNoteDocument } from "./hooks/useNoteDocument";
import SaveIndicator from "./components/SaveIndicator";
import NoteSkeleton from "./components/NoteSkeleton";
import { routes } from "@/utils/routes";
import SaveConflictNotice from "./components/SaveConflictNotice";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, MoreHorizontal } from "lucide-react";
import { useCallback, useState, type ReactElement } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "./style.css";
import MobileNoteDetailSheet from "./components/MobileNoteDetailSheet";
import NoteBreadcrumb from "./components/NoteBreadcrumb";
import NoteDocument from "@/components/note/NoteDocument";
import { DEFAULT_NOTE_COVER } from "@/components/note/noteDefaults";

const DEFAULT_TITLE = "未命名文档";

/**
 * @returns 正文、目录和版本冲突提示，草稿就绪前显示文档占位。
 */
export default function NoteEditor(): ReactElement {
  const { Id: noteId } = useParams();
  const ownerId = requireSession().user.id;
  const { pendingTags, saveTags } = useNoteTagSelection(ownerId, noteId);
  const navigate = useNavigate();
  const { data, isLoading, ancestors } = useNoteDocument(ownerId, noteId ?? "");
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
  const [mobileActionsOpen, setMobileActionsOpen] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const isMobile = useIsMobile();
  const [editor, setEditor] = useState<Editor | null>(null);

  const [actionsNoteId, setActionsNoteId] = useState(noteId);
  if (actionsNoteId !== noteId) {
    setActionsNoteId(noteId);
    setMobileActionsOpen(false);
    setTagsOpen(false);
  }

  const handleAddCover = useCallback(() => {
    if (!data?.cover) updateProperties({ cover: DEFAULT_NOTE_COVER });
  }, [data?.cover, updateProperties]);

  if (!noteId || isLoading || !data || !isContentReady) return <NoteSkeleton />;

  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden">
      <Header className="border-b border-border-row bg-surface/98 md:bg-canvas/95">
        {isMobile ? (
          <div className="grid h-full grid-cols-[68px_minmax(0,1fr)_68px] items-center gap-1">
            <button
              aria-label="返回笔记"
              className="grid size-11 place-items-center rounded-control text-text-subtle transition-colors tool-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              onClick={() => navigate(routes.noteLib)}
              type="button"
            >
              <ArrowLeft className="size-5" />
            </button>
            <div className="truncate text-center text-[14px] font-medium text-text-primary">
              {headerTitle}
            </div>
            <div className="flex items-center justify-end gap-1">
              <SaveIndicator compact status={saveStatus} />
              <button
                aria-label="笔记更多操作"
                className="grid size-11 place-items-center rounded-control text-text-subtle transition-colors tool-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                onClick={() => setMobileActionsOpen(true)}
                type="button"
              >
                <MoreHorizontal className="size-5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 items-center justify-between gap-4 px-2">
            <NoteBreadcrumb ancestors={ancestors} current={{ _id: noteId, title: headerTitle }} />
            <div className="flex shrink-0 items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-text-muted">
                <span>公开发布</span>
                <Switch
                  checked={data.published}
                  onCheckedChange={(published) => updateProperties({ published })}
                />
              </label>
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
          data={pendingTags ? { ...data, tags: pendingTags } : data}
          title={title}
          onTitleChange={setTitle}
          onUpdate={(properties) => {
            if (properties.tags !== undefined) saveTags(properties.tags);
            if (properties.cover !== undefined) updateProperties({ cover: properties.cover });
          }}
          tagsOpen={tagsOpen}
          onTagsOpenChange={setTagsOpen}
          outline={editor ? <HeadingToc editor={editor} isMobile={isMobile} /> : null}
        >
          <TiptapEditor
            canApplyExternalContent={canApplyExternalContent}
            onChange={setContent}
            onEditorReady={setEditor}
            serverValue={content}
          />
        </NoteDocument>
      </main>

      {isMobile ? (
        <MobileNoteDetailSheet
          hasCover={Boolean(data.cover)}
          hasTags={(pendingTags ?? data.tags).length > 0}
          open={mobileActionsOpen}
          published={data.published}
          title={headerTitle}
          onAddCover={handleAddCover}
          onAddTag={() => setTagsOpen(true)}
          onOpenChange={setMobileActionsOpen}
          onPublishedChange={(published) => updateProperties({ published })}
        />
      ) : null}
    </div>
  );
}
