import { type Note } from "@/api/note";
import { Button } from "@/components/ui/button";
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
import { ChevronDown, Expand, FileText, X } from "lucide-react";
import { lazy, Suspense, useMemo, useState, type ReactElement, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import "./style.css";

const DEFAULT_TITLE = "未命名文档";
const TiptapEditor = lazy(() => import("@/components/editor/TiptapEditor"));

type LazyTargetPickerProps = {
  blockedIds: Set<string>;
  onCancel: () => void;
  onSelect: (note: Note | null) => void;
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
  const all = useAtomValue(allNotesAtom);
  const recent = useAtomValue(recentNoteAtom);
  const loading = all.isLoading || recent.isLoading;
  const emptyMessage = all.isError || recent.isError ? "目录加载失败" : "暂无笔记";
  const targets = useMemo(
    () => getRecentTargetNotes(recent.data ?? [], all.data ?? []),
    [all.data, recent.data],
  );

  return (
    <NoteTargetPicker
      allNotes={all.data}
      autoFocus
      blockedIds={blockedIds}
      className="h-[min(440px,65dvh)] max-h-[calc(var(--popover-available-height)-2px)] w-[min(420px,calc(100vw-32px))]"
      disabled={loading}
      emptyMessage={loading ? "加载中…" : emptyMessage}
      onCancel={onCancel}
      onSelect={onSelect}
      onSelectRoot={() => onSelect(null)}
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
  const releaseEditor = (): void => {
    setEditor(null);
    setOriginId(null);
  };

  /** 工具栏、遮罩与 Esc 共用草稿提交路径。 */
  const closeDraft = (): void => {
    void draft.submitDraft({ onSubmitted: releaseEditor });
  };

  /** 提交仍由原草稿控制器负责校验和保存。 */
  const createNoteHandler = (): void => {
    void draft.submitDraft({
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
        className="@container/draft h-[min(80dvh,48rem)] md:aspect-[4/3] md:h-[min(86dvh,48rem)] md:w-auto md:max-w-full md:px-0 md:py-4"
        fixedHeader
        keepPresentationWhileOpen
        onCancel={closeDraft}
        open={open}
        showClose={false}
        title={
          <div className="flex min-w-0 items-center gap-1 text-sm @[480px]/draft:gap-2 md:pr-2 md:pl-6">
            <Button
              aria-label="全页打开"
              title="全页打开"
              variant="ghost"
              size="toolbar"
              className="shrink-0 text-text-muted max-md:min-w-11 pointer-coarse:min-h-11"
              onClick={createNoteHandler}
            >
              <Expand aria-hidden="true" />
              <span className="hidden @[600px]/draft:inline">全页打开</span>
            </Button>
            <span aria-hidden="true" className="mx-1 hidden h-5 w-px shrink-0 bg-border-row @[400px]/draft:block" />
            <Popover
              className="overflow-hidden rounded-panel border border-border-toolbar bg-surface p-0 shadow-soft"
              ariaLabel="选择存放位置"
              onOpen={() => draft.setTargetPickerOpen(true)}
              onClose={() => draft.setTargetPickerOpen(false)}
              open={draft.targetPickerOpen}
              trigger={
                <button
                  className={clsx(
                    "flex h-8 min-w-0 items-center gap-2 rounded-control px-2 text-text-muted transition-colors max-md:h-11 max-md:min-w-11 pointer-coarse:h-11",
                    "tool-feedback hover:text-text-primary",
                    draft.targetPickerOpen && "bg-bg-selected text-text-primary",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                  )}
                  aria-expanded={draft.targetPickerOpen}
                  type="button"
                >
                  <span className="hidden shrink-0 text-text-subtle @[480px]/draft:inline">位置</span>
                  <FileText className="hidden size-4 shrink-0 text-text-subtle @[400px]/draft:block" />
                  <span className="max-w-[180px] truncate font-medium text-text-primary sm:max-w-[280px]">
                    {draft.targetNote ? draft.targetNote.title || DEFAULT_TITLE : "我的笔记"}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={clsx(
                      "size-4 shrink-0 motion-safe:transition-transform",
                      draft.targetPickerOpen && "rotate-180",
                    )}
                  />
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
            <div role="status" className="ml-auto shrink-0 text-xs font-normal text-text-subtle">
              {draft.saveStatus === "error" ? (
                <Button variant="ghost" size="xs" aria-label="保存失败，重试" onClick={draft.retry}>
                  <span className="hidden @[320px]/draft:inline">保存失败</span>
                  重试
                </Button>
              ) : (
                {
                  idle: "草稿",
                  saving: "保存中…",
                  saved: "已保存",
                  conflict: "版本冲突",
                }[draft.saveStatus]
              )}
            </div>
            <Button
              aria-label="关闭对话框"
              variant="ghost"
              size="icon"
              className="shrink-0 pointer-coarse:size-11"
              onClick={closeDraft}
            >
              <X aria-hidden="true" />
            </Button>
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
            {draft.saveStatus === "conflict" && (
              <p className="text-balance text-sm text-text-muted" role="status">
                正文已更新，点「全页打开」处理冲突。
              </p>
            )}
            {draft.saveStatus === "error" && (
              <p className="text-balance text-sm text-text-muted" role="status">
                <span className="@[320px]/draft:hidden">保存失败。</span>
                本次会话内，再次新建可恢复草稿。
              </p>
            )}
            <Suspense
              fallback={
                <div className="text-text-muted" role="status">
                  加载中…
                </div>
              }
            >
              <TiptapEditor
                {...NOTE_EDITOR_ADAPTER}
                onEditorReady={setEditor}
                variant="draft"
                className="create-note-editor"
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
