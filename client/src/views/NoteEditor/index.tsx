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
import { ArrowLeft, Maximize2, Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useWritingFocus } from "./hooks/useWritingFocus";
import NoteLoadError from "./components/NoteLoadError";
import NoteMoreMenu from "./components/NoteMoreMenu";
import NoteSeriesEditor from "./components/NoteSeriesEditor";
import clsx from "clsx";
import { useCallback, useState, type ReactElement } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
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
  return <EditorPage key={ownerId + "/" + noteId} noteId={noteId} ownerId={ownerId} />;
}

/** 切换笔记时隔离草稿和未完成的上传，布局变化保持同一棵文档树。 */
function EditorPage({ noteId, ownerId }: { noteId?: string; ownerId: string }): ReactElement {
  const location = useLocation();
  const { pendingTags, failedTags, saveTags } = useNoteTagSelection(ownerId, noteId);
  const navigate = useNavigate();
  const returnTo = useMobileReturnTo(routes.noteLib);
  const recycle = useRecycleNotes(noteId ?? "");
  const { data, isLoading, failed, retry, ancestors, publicationCheck } = useNoteDocument(
    ownerId,
    noteId ?? "",
  );
  const {
    canApplyExternalContent,
    loadRemoteAfterBackup,
    isContentReady,
    content,
    headerTitle,
    saveStatus: draftStatus,
    retrySave,
    setContent,
    setTitle,
    title,
    updateProperties,
  } = useNoteEditorDraft({
    data,
    defaultTitle: DEFAULT_TITLE,
    noteId,
  });
  const isMobile = useIsMobile();
  useDocumentTitle(headerTitle);
  const [titleHidden, setTitleHidden] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [imageCount, setImageCount] = useState(0);
  const uploadImage = useCallback(async (file: File, signal?: AbortSignal): Promise<string> => {
    setImageCount((count) => count + 1);
    try {
      return await NOTE_EDITOR_ADAPTER.onUploadImage(file, signal);
    } finally {
      setImageCount((count) => count - 1);
    }
  }, []);
  const uploading = coverUploading || imageCount > 0;
  const saveStatus =
    draftStatus === "conflict"
      ? "conflict"
      : failedTags || draftStatus === "error"
        ? "error"
        : pendingTags || uploading
          ? "saving"
          : draftStatus;
  const publication = useNotePublication(data, saveStatus, publicationCheck);
  const saving = draftStatus === "saving" || uploading || Boolean(pendingTags);
  const indicator = (
    <SaveIndicator
      compact={isMobile}
      status={saveStatus}
      uploading={uploading}
      onRetry={() => {
        if (failedTags) saveTags(failedTags);
        retrySave();
      }}
    />
  );
  const [coverEditorOpen, setCoverEditorOpen] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const [seriesOpen, setSeriesOpen] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);

  const { focused, toggle } = useWritingFocus(
    editor,
    isMobile,
    tagsOpen || coverEditorOpen || seriesOpen,
  );
  if (isLoading) return <NoteSkeleton />;
  if (!noteId || !data || noteId !== data._id) {
    return <NoteLoadError failed={failed} retry={retry} />;
  }
  if (!isContentReady) return <NoteSkeleton />;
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
    <div
      className={clsx(
        "flex h-full min-w-0 flex-col overflow-hidden",
        focused && "note-editor--focused",
      )}
    >
      <Header
        className={clsx(
          "bg-surface motion-safe:transition-colors",
          headerHidden && "border-border-row",
        )}
      >
        {isMobile ? (
          <div className="flex h-full min-w-0 items-center gap-1">
            <MobileHeaderActionButton
              label="返回"
              icon={ArrowLeft}
              onClick={() => navigate(returnTo)}
            />
            <div
              aria-hidden={!titleHidden}
              className={clsx(
                "min-w-0 flex-1 truncate text-[15px] font-medium text-text-primary motion-safe:transition-opacity",
                !titleHidden && "opacity-0",
              )}
            >
              {headerTitle}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {indicator}
              {outline}
              <MobileNoteDetailSheet
                key={noteId}
                note={note}
                publication={publication}
                title={headerTitle}
                saving={saving}
                onUpdate={updateProperties}
                onEditCover={() => setCoverEditorOpen(true)}
                onManageTags={() => setTagsOpen(true)}
                onEditSeries={() => setSeriesOpen(true)}
                onRecycle={confirmRecycle}
              />
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 items-center justify-between gap-4 px-2">
            <NoteBreadcrumb
              className="note-editor__secondary"
              ancestors={ancestors}
              current={{ _id: noteId, title: headerTitle }}
            />
            <div className="flex shrink-0 items-center gap-1">
              {indicator}
              <div className={publication.published ? undefined : "note-editor__secondary"}>
                <NotePublishControl key={noteId} publication={publication} />
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-pressed={focused}
                aria-label={focused ? "退出专注" : "专注写作"}
                title={focused ? "退出专注 (Esc)" : "专注写作"}
                onMouseDown={(event) => event.preventDefault()}
                onClick={toggle}
              >
                {focused ? <Minimize2 /> : <Maximize2 />}
              </Button>
              <div className="note-editor__secondary">
                <NoteMoreMenu
                  note={note}
                  disabled={saving}
                  onStatus={(status) => updateProperties({ status })}
                  onManageTags={() => setTagsOpen(true)}
                  onEditSeries={() => setSeriesOpen(true)}
                  onEditCover={() => setCoverEditorOpen(true)}
                  onRecycle={confirmRecycle}
                />
              </div>
            </div>
          </div>
        )}
      </Header>
      {seriesOpen && <NoteSeriesEditor note={note} onClose={() => setSeriesOpen(false)} />}
      {saveStatus === "conflict" && (
        <SaveConflictNotice content={content} loadRemoteAfterBackup={loadRemoteAfterBackup} />
      )}

      <main className="min-h-0 flex-1 overflow-hidden max-md:bg-surface">
        <NoteDocument
          key={noteId}
          editor={editor}
          focusTitle={location.state?.focusNewNoteTitle === true && !title}
          onCoverUploading={setCoverUploading}
          onTitleHiddenChange={setTitleHidden}
          onHeaderHiddenChange={setHeaderHidden}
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
            onUploadImage={uploadImage}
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
