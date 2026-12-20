import { type Note } from "@/api/note";
import { Modal } from "@/components/ui/dialog";
import Popover from "@/components/ui/popover";
import NoteTargetPicker from "@/components/note/NoteTargetPicker";
import NoteDocument from "@/components/note/NoteDocument";
import { CreateNoteDialogContext } from "@/components/note/createNoteDialogContext";
import { NOTE_EDITOR_ADAPTER } from "@/components/note/noteEditorAdapter";
import type { Editor } from "@tiptap/core";
import { useCreateNoteDraft } from "./useCreateNoteDraft";
import { getRecentTargetNotes } from "@/lib/note/library";
import { allNotesAtom, recentNoteAtom } from "@/store/atom/note/noteAtom";
import clsx from "clsx";
import { useAtomValue } from "jotai";
import { Expand, FileText } from "lucide-react";
import { lazy, Suspense, useMemo, useState, type ReactElement, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

const DEFAULT_TITLE = "未命名文档";
const TiptapEditor = lazy(() => import("@/components/editor/TiptapEditor"));

type LazyTargetPickerProps = {
  blockedIds: Set<string>;
  onCancel: () => void;
  onSelect: (note: Note) => void;
  selectedId?: string;
};

/**
 * 按需加载目录选择器，避免打开创建弹窗时立即渲染整棵树。
 * @param props 当前选择和目标变更回调。
 * @returns 带加载状态的目录选择器。
 */
function LazyTargetPicker({
  blockedIds,
  onCancel,
  onSelect,
  selectedId,
}: LazyTargetPickerProps): ReactElement {
  const { data: allNotes = [], isLoading: allNotesLoading } = useAtomValue(allNotesAtom);
  const { data: recentNotes = [], isLoading: recentNotesLoading } = useAtomValue(recentNoteAtom);
  const targets = useMemo(
    () => getRecentTargetNotes(recentNotes, allNotes),
    [allNotes, recentNotes],
  );

  return (
    <NoteTargetPicker
      allNotes={allNotes}
      autoFocus
      blockedIds={blockedIds}
      className="h-[min(440px,65dvh)] w-[min(420px,calc(100vw-32px))]"
      disabled={allNotesLoading || recentNotesLoading}
      emptyMessage={allNotesLoading || recentNotesLoading ? "正在加载..." : "暂无可添加的位置"}
      onCancel={onCancel}
      onSelect={onSelect}
      placeholder="添加到..."
      selectedId={selectedId}
      targets={targets}
    />
  );
}

/**
 * 将新建弹窗挂在工作区中，跨断点时允许侧栏或首页入口独立卸载。
 * @param props 包含所有新建入口的工作区内容。
 * @returns 共享创建操作的工作区与保留当前草稿的弹窗。
 */
export default function CreateNoteDialog({ children }: { children: ReactNode }): ReactElement {
  const [originId, setOriginId] = useState<string | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const navigate = useNavigate();
  const draft = useCreateNoteDraft();
  const { createDraftNote, creating } = draft;
  const open = Boolean(draft.draftNote);
  const actions = useMemo(
    () => ({
      creating,
      originId,
      /** 只记录首次打开时的目录，选择其他存放位置不改变侧栏展开状态。 */
      openDraft(parent?: Note) {
        if (!open && createDraftNote(parent ?? null)) setOriginId(parent?._id ?? null);
      },
    }),
    [createDraftNote, creating, open, originId],
  );
  const blockedTargetIds = useMemo(() => {
    return new Set(draft.draftNote ? [draft.draftNote._id] : []);
  }, [draft.draftNote]);

  /** 关闭或转入完整页后，释放本次入口和编辑器引用。 */
  const releaseEditor = () => {
    setEditor(null);
    setOriginId(null);
  };

  /** 提交仍由原草稿控制器负责校验和保存。 */
  const createNoteHandler = () => {
    draft.submitDraft({
      onCreated: (note) => {
        navigate(`/note/${note._id}`);
      },
      onSubmitted: releaseEditor,
    });
  };

  return (
    <CreateNoteDialogContext value={actions}>
      {children}
      <Modal
        className="h-[min(80dvh,48rem)] md:aspect-[4/3] md:h-[min(86dvh,48rem)] md:w-auto md:max-w-full md:px-0 md:py-4"
        fixedHeader
        keepPresentationWhileOpen
        onCancel={() => {
          releaseEditor();
          draft.resetDraft();
        }}
        open={open}
        showClose={false}
        title={
          <div className="flex min-w-0 items-center gap-2 text-sm md:px-6">
            <button
              aria-label="在完整页面中打开"
              className={clsx(
                "grid size-8 shrink-0 place-items-center rounded-control text-text-muted transition-colors max-md:size-11 pointer-coarse:size-11",
                "tool-feedback hover:text-text-primary",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
              )}
              onClick={createNoteHandler}
              type="button"
            >
              <Expand className="size-4" />
            </button>
            <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-border-row" />
            <Popover
              className="overflow-hidden rounded-panel border border-border-toolbar bg-surface shadow-soft"
              onClickOutside={() => {
                draft.setTargetPickerOpen(false);
              }}
              open={draft.targetPickerOpen}
              trigger={
                <button
                  className={clsx(
                    "flex h-8 min-w-0 items-center gap-2 rounded-control px-2 text-text-muted transition-colors max-md:h-11 pointer-coarse:h-11",
                    "tool-feedback hover:text-text-primary",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                  )}
                  onClick={() => {
                    draft.setTargetPickerOpen(!draft.targetPickerOpen);
                  }}
                  type="button"
                >
                  <span className="hidden shrink-0 text-text-subtle sm:inline">存放到</span>
                  <FileText className="size-4 shrink-0 text-text-subtle" />
                  <span className="max-w-[180px] truncate font-medium text-text-primary sm:max-w-[280px]">
                    {draft.targetNote ? draft.targetNote.title || DEFAULT_TITLE : "我的笔记"}
                  </span>
                </button>
              }
            >
              {draft.targetPickerOpen ? (
                <LazyTargetPicker
                  blockedIds={blockedTargetIds}
                  onCancel={() => draft.setTargetPickerOpen(false)}
                  onSelect={draft.selectParent}
                  selectedId={draft.targetNote?._id}
                />
              ) : null}
            </Popover>
          </div>
        }
      >
        {draft.ready && draft.draftNote ? (
          <NoteDocument
            key={draft.draftNote._id}
            editor={editor}
            draft
            data={draft.draftNote}
            title={draft.title}
            onTitleChange={draft.syncTitle}
            onUpdate={draft.updateDocumentProperties}
          >
            {draft.saveStatus === "error" && (
              <p className="text-sm text-text-muted" role="status">
                保存失败，草稿已保留。
              </p>
            )}
            {draft.saveStatus === "conflict" && (
              <p className="text-sm text-text-muted" role="status">
                正文版本已变化，可在完整页面中处理。
              </p>
            )}
            <Suspense
              fallback={
                <div className="text-text-muted" role="status">
                  正在加载编辑器…
                </div>
              }
            >
              <TiptapEditor
                {...NOTE_EDITOR_ADAPTER}
                onEditorReady={setEditor}
                variant="draft"
                defaultValue={draft.content}
                onChange={draft.syncContent}
              />
            </Suspense>
          </NoteDocument>
        ) : null}
      </Modal>
    </CreateNoteDialogContext>
  );
}
