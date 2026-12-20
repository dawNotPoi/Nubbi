import type { NoteSaveStatus } from "@/lib/note/types";
import type { AuthSession } from "@/lib/auth/auth-client";
import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { newNote, type Note, type NoteWithContent } from "@/api/note";
import { createNoteAtom, updateNotePropertiesAtom } from "@/store/atom/note/noteMutationAtom";
import { useNoteDraft } from "@/hooks/useNoteDraft";
import { toast } from "@/components/ui/toast";
import { useAtomValue } from "jotai";
import { useCallback, useRef, useState } from "react";

type SubmitDraftOptions = {
  onCreated?: (note: NoteWithContent) => void;
  onSubmitted?: () => void;
};

type DocumentProperties = Pick<Note, "cover" | "tags">;

const DEFAULT_DRAFT_TITLE = "未命名文档";

/** 统一处理新笔记标题中的首尾空白。 */
const normalizeDraftTitle = (title: string): string => (title.trim() ? title : DEFAULT_DRAFT_TITLE);

interface CreateNoteDraft {
  draftNote: NoteWithContent | null;
  title: string;
  content: string;
  creating: boolean;
  ready: boolean;
  saveStatus: NoteSaveStatus | undefined;
  targetNote: Note | null;
  targetPickerOpen: boolean;
  setTargetPickerOpen: (open: boolean) => void;
  selectParent: (parent: Note) => void;
  createDraftNote: (parent: Note | null) => NoteWithContent | null;
  resetDraft: () => void;
  submitDraft: (options?: SubmitDraftOptions) => Promise<void>;
  syncContent: (value: string) => void;
  syncTitle: (value: string) => void;
  updateDocumentProperties: (properties: Partial<DocumentProperties>) => void;
}

/**
 * 管理笔记弹窗的草稿、存放位置及延迟保存。
 * @returns 草稿状态与创建、编辑、关闭操作。
 */
export const useCreateNoteDraft = (): CreateNoteDraft => {
  const [targetNote, setTargetNote] = useState<Note | null>(null);
  const [targetPickerOpen, setTargetPickerOpen] = useState(false);
  const [draftNote, setDraftNote] = useState<NoteWithContent | null>(null);
  const [creation, setCreation] = useState<Promise<boolean>>();
  const [title, setTitleState] = useState("");
  const draftNoteRef = useRef<NoteWithContent | null>(null);
  const draftSessionRef = useRef<AuthSession | null>(null);
  const documentSaveRef = useRef<{
    confirmed: DocumentProperties;
    pending: Promise<boolean>;
  } | null>(null);
  const { mutateAsync: createNote, isPending: creating } = useAtomValue(createNoteAtom);
  const propertiesMutation = useAtomValue(updateNotePropertiesAtom);
  const draft = useNoteDraft(draftNote ?? undefined, creation);

  /** 关闭视图后，由共享草稿完成尚未确认的写入。 */
  const resetDraft = useCallback(() => {
    draftNoteRef.current = null;
    draftSessionRef.current = null;
    documentSaveRef.current = null;
    setTargetPickerOpen(false);
    setDraftNote(null);
    setCreation(undefined);
    setTitleState("");
    setTargetNote(null);
  }, []);

  /**
   * 点击入口时立即确定初始目录，创建完成后才允许写入封面和标签。
   * @param parent 本次触发的父笔记，首页传入空值。
   * @returns 当前会话的草稿，会话已失效时返回空值。
   */
  const createDraftNote = useCallback(
    (parent: Note | null) => {
      if (draftNoteRef.current) {
        return draftSessionRef.current && isCurrentSession(draftSessionRef.current)
          ? draftNoteRef.current
          : null;
      }

      const authSession = requireSession();
      const note = newNote({
        content: "",
        parentId: parent?._id ?? null,
        title: DEFAULT_DRAFT_TITLE,
      });

      draftNoteRef.current = note;
      draftSessionRef.current = authSession;
      setTargetNote(parent);
      setDraftNote(note);
      const created = createNote({ note }).then(
        () => isCurrentSession(authSession),
        () => {
          if (isCurrentSession(authSession)) toast.error("笔记创建失败");
          return false;
        },
      );
      setCreation(created);
      documentSaveRef.current = {
        confirmed: { cover: note.cover, tags: note.tags },
        pending: created,
      };

      return note;
    },
    [createNote],
  );

  /**
   * 先显示用户的编辑，再按本篇草稿的创建与修改顺序持久化。关闭弹窗后仍完成已提交的修改。
   * @param properties 本次更改的封面或标签。
   * @returns 无返回值。
   */
  const updateDocumentProperties = (properties: Partial<DocumentProperties>): void => {
    const note = draftNoteRef.current;
    const session = draftSessionRef.current;
    const save = documentSaveRef.current;
    if (!note || note._id !== draftNote?._id || !session || !save || !isCurrentSession(session))
      return;

    const next = { ...note, ...properties };
    draftNoteRef.current = next;
    setDraftNote(next);
    save.pending = save.pending.then(async (created) => {
      if (!created || !isCurrentSession(session)) return false;
      try {
        await propertiesMutation.mutateAsync({
          noteId: note._id,
          parentId: note.parentId,
          properties,
        });
        Object.assign(save.confirmed, properties);
      } catch {
        if (!isCurrentSession(session)) return false;
        const current = draftNoteRef.current;
        if (current?._id === note._id) {
          const restored = { ...current };
          if (properties.cover !== undefined && current.cover === properties.cover)
            restored.cover = save.confirmed.cover;
          if (properties.tags !== undefined && current.tags === properties.tags)
            restored.tags = save.confirmed.tags;
          draftNoteRef.current = restored;
          setDraftNote(restored);
        }
        toast.error("笔记属性保存失败，请重试");
      }
      return true;
    });
  };

  /**
   * 只为当前会话的创建草稿切换父笔记。
   * @param nextParent 选择的上级笔记。
   * @returns 无返回值。
   */
  const selectParent = (nextParent: Note) => {
    const currentNote = draftNoteRef.current;
    const authSession = draftSessionRef.current;
    if (currentNote && (!authSession || !isCurrentSession(authSession))) return;

    setTargetNote(nextParent);
    setTargetPickerOpen(false);

    if (!currentNote || !authSession) return;

    const nextNote = {
      ...currentNote,
      parentId: nextParent._id,
    };
    draftNoteRef.current = nextNote;
    setDraftNote(nextNote);
    propertiesMutation.mutate({
      noteId: currentNote._id,
      parentId: currentNote.parentId,
      properties: { parentId: nextParent._id },
    });
  };

  /** 标题输入允许临时留空，持久化沿用新建笔记的默认标题。 */
  const syncTitle = (nextTitle: string) => {
    setTitleState(nextTitle);
    draft?.edit("title", normalizeDraftTitle(nextTitle));
  };

  /** 在完整页面接管前等待当前草稿的封面和标签写入。 */
  const submitDraft = async ({ onCreated, onSubmitted }: SubmitDraftOptions = {}) => {
    const note = draftNoteRef.current;
    const authSession = draftSessionRef.current;
    if (!note || !authSession || !isCurrentSession(authSession)) return;

    void draft?.flush();
    const save = documentSaveRef.current;
    if (!save) return;
    let pending: Promise<boolean>;
    do {
      pending = save.pending;
      if (
        !(await pending) ||
        !isCurrentSession(authSession) ||
        draftNoteRef.current?._id !== note._id
      )
        return;
    } while (pending !== save.pending);
    onCreated?.(draftNoteRef.current);
    if (!isCurrentSession(authSession)) return;
    resetDraft();
    onSubmitted?.();
  };

  return {
    createDraftNote,
    creating,
    content: draft?.content ?? "",
    ready: Boolean(draft),
    saveStatus: draft?.status,
    draftNote,
    resetDraft,
    selectParent,
    setTargetPickerOpen,
    submitDraft,
    syncContent: (value: string) => draft?.edit("content", value),
    syncTitle,
    updateDocumentProperties,
    targetNote,
    targetPickerOpen,
    title,
  };
};
