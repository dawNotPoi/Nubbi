import { requireSession } from "@/lib/auth/auth-navigation";
import TiptapEditor from "@/components/editor/tiptap";
import HeadingTOC from "./components/heading-toc";
import { Header } from "@/components/layout/Header";
import { useIsMobile } from "@/hooks/useIsMobile";
import type { Editor } from "@tiptap/react";
import { useNoteEditorDraft } from "./hooks/useNoteEditorDraft";
import { useNoteTagSelection } from "./hooks/useNoteTagSelection";
import type { NoteSaveStatus } from "@/lib/note/types";
import { noteKeys } from "@/lib/note/keys";
import { getNoteAncestors, getNoteDetail } from "@/api/note";
import { routes } from "@/utils/routes";
import { useQuery } from "@tanstack/react-query";
import SaveConflictNotice from "./SaveConflictNotice";
import { Switch } from "@/components/ui/switch";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  LoaderCircle,
  MoreHorizontal,
} from "lucide-react";
import { useCallback, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "./index.css";
import MobileNoteDetailSheet from "./MobileNoteDetailSheet";
import NoteBreadcrumb from "./NoteBreadcrumb";
import { NoteDocument } from "@/components/note/document/NoteDocument";
import { DEFAULT_NOTE_COVER } from "@/components/note/document/noteDefaults";

const DEFAULT_TITLE = "未命名文档";
function NoteSkeleton() {
  return (
    <div className="min-w-0 animate-pulse">
      <main className="note-document">
        <div className="note-document__column">
          <div className="h-9 w-2/3 rounded-panel bg-bg-hover md:h-11" />
          <div className="mt-8 space-y-4">
            <div className="h-4 w-full rounded-compact bg-bg-hover" />
            <div className="h-4 w-[92%] rounded-compact bg-bg-hover" />
            <div className="h-4 w-[96%] rounded-compact bg-bg-hover" />
            <div className="h-4 w-[78%] rounded-compact bg-bg-hover" />
            <div className="h-4 w-[88%] rounded-compact bg-bg-hover" />
          </div>
        </div>
      </main>
    </div>
  );
}

function SaveIndicator({ compact = false, status }: { compact?: boolean; status: NoteSaveStatus }) {
  if (status === "idle") return null;

  const isSaving = status === "saving";
  const isError = status === "error";
  const isConflict = status === "conflict";
  if (compact && !isSaving && !isError && !isConflict) return null;

  const label = isSaving
    ? "正在保存"
    : isConflict
      ? "远端版本已更新"
      : isError
        ? "保存失败"
        : "已保存";

  return (
    <div role="status" className="flex items-center gap-1.5 text-xs text-text-muted" title={label}>
      {isSaving ? (
        <LoaderCircle className="size-4 animate-spin text-text-muted" />
      ) : isError || isConflict ? (
        <AlertCircle className="size-4 text-[var(--status-inbox-text)]" />
      ) : (
        <CheckCircle2 className="size-4 text-[var(--status-active-text)]" />
      )}
      <span className={compact ? "sr-only" : "hidden sm:inline"}>{label}</span>
    </div>
  );
}

export default function Note() {
  const { Id } = useParams();
  const ownerId = requireSession().user.id;
  const { pendingTags, saveTags } = useNoteTagSelection(ownerId, Id);
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: noteKeys.detail(ownerId, Id!),
    queryFn: async () => {
      const response = await getNoteDetail(Id!);
      return response.data;
    },
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });
  const { data: ancestors = [] } = useQuery({
    queryKey: noteKeys.ancestors(ownerId, Id!),
    queryFn: async () => {
      const response = await getNoteAncestors(Id!);
      return response.data || [];
    },
    enabled: Boolean(Id),
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });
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
    noteId: Id,
  });
  const [mobileActionsOpen, setMobileActionsOpen] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const isMobile = useIsMobile();
  const [editor, setEditor] = useState<Editor | null>(null);

  const [actionsNoteId, setActionsNoteId] = useState(Id);
  if (actionsNoteId !== Id) {
    setActionsNoteId(Id);
    setMobileActionsOpen(false);
    setTagsOpen(false);
  }

  const handleAddCover = useCallback(() => {
    if (!data?.cover) updateProperties({ cover: DEFAULT_NOTE_COVER });
  }, [data?.cover, updateProperties]);

  if (!Id || isLoading || !data || !isContentReady) return <NoteSkeleton />;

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
            <div className="truncate text-center text-[14px] font-medium text-text-primary">{headerTitle}</div>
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
            <NoteBreadcrumb
              ancestors={ancestors}
              current={{ _id: Id, title: headerTitle }}
            />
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
      {saveStatus === "conflict" && <SaveConflictNotice content={content} loadRemoteAfterBackup={loadRemoteAfterBackup} />}

      <main className="min-h-0 flex-1 overflow-hidden bg-surface md:bg-canvas">
        <NoteDocument
          key={Id}
          data={pendingTags ? { ...data, tags: pendingTags } : data}
          title={title}
          onTitleChange={setTitle}
          onUpdate={(properties) => {
            if (properties.tags !== undefined) saveTags(properties.tags);
            if (properties.cover !== undefined) updateProperties({ cover: properties.cover });
          }}
          tagsOpen={tagsOpen}
          onTagsOpenChange={setTagsOpen}
          outline={editor ? <HeadingTOC editor={editor} isMobile={isMobile} /> : null}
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
