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
  onSubmitted: () => void;
};

type DocumentProperties = Pick<Note, "cover" | "tags" | "parentId">;

interface DraftSession {
  auth: AuthSession;
  note: NoteWithContent;
  confirmed?: DocumentProperties;
  created: Promise<boolean>;
  resolveCreation: (created: boolean) => void;
  pending?: Promise<boolean>;
  finishing: boolean;
}

interface CreateNoteDraft {
  draftNote: NoteWithContent | null;
  title: string;
  content: string;
  creating: boolean;
  ready: boolean;
  saveStatus: NoteSaveStatus;
  targetNote: Note | null;
  targetPickerOpen: boolean;
  setTargetPickerOpen: (open: boolean) => void;
  selectParent: (parent: Note | null) => void;
  createDraftNote: (parent: Note | null) => NoteWithContent | null;
  submitDraft: (options: SubmitDraftOptions) => Promise<void>;
  retry: () => void;
  syncContent: (value: string) => void;
  syncTitle: (value: string) => void;
  updateDocumentProperties: (properties: Partial<DocumentProperties>) => void;
}

const DEFAULT_DRAFT_TITLE = "未命名文档";

/** 编辑器只等待最终创建成功，单次请求的失败不会令后续重试永久失败。 */
function startSession(parent: Note | null): DraftSession {
  let resolveCreation!: DraftSession["resolveCreation"];
  const created = new Promise<boolean>((resolve) => {
    resolveCreation = resolve;
  });
  return {
    auth: requireSession(),
    note: newNote({ title: DEFAULT_DRAFT_TITLE, parentId: parent?._id ?? null }),
    created,
    resolveCreation,
    finishing: false,
  };
}

/**
 * 管理本地草稿及唯一的创建请求，目录、封面和标签以服务端确认顺序写入。
 * @returns 草稿状态与创建、编辑、重试、关闭操作。
 */
export function useCreateNoteDraft(): CreateNoteDraft {
  const [targetNote, setTargetNote] = useState<Note | null>(null);
  const [targetPickerOpen, setTargetPickerOpen] = useState(false);
  const [draftNote, setDraftNote] = useState<NoteWithContent | null>(null);
  const [creation, setCreation] = useState<Promise<boolean>>();
  const [status, setStatus] = useState<NoteSaveStatus>("idle");
  const [title, setTitle] = useState("");
  const [hidden, setHidden] = useState(false);
  const current = useRef<DraftSession | null>(null);
  const { mutateAsync: createNote, isPending: creating } = useAtomValue(createNoteAtom);
  const { mutateAsync: updateProperties } = useAtomValue(updateNotePropertiesAtom);
  const draft = useNoteDraft(draftNote ?? undefined, creation);

  /** 入口仅分配本地标识，目录中尚无对应条目。 */
  const createDraftNote = useCallback((parent: Note | null): NoteWithContent | null => {
    if (current.current && isCurrentSession(current.current.auth)) {
      setHidden(false);
      return current.current.note;
    }
    setHidden(false);
    const session = startSession(parent);
    current.current = session;
    setTargetNote(parent);
    setDraftNote(session.note);
    setCreation(session.created);
    setStatus("idle");
    setTitle("");
    return session.note;
  }, []);

  /** 过期的编辑器回调不能写入下一篇草稿。 */
  const activeSession = (): DraftSession | null => {
    const session = current.current;
    return session && session.note._id === draftNote?._id && isCurrentSession(session.auth)
      ? session
      : null;
  };

  /** 请求期间继续接收编辑，每轮只写相对已确认目录和属性的最新差异。 */
  const persist = async (session: DraftSession): Promise<boolean> => {
    try {
      if (activeSession() !== session) return false;
      if (!session.confirmed) {
        const note = session.note;
        await createNote({ note });
        if (activeSession() !== session) return false;
        session.confirmed = note;
        session.resolveCreation(true);
      }
      while (activeSession() === session) {
        const note = session.note;
        const previous = session.confirmed;
        const properties: Partial<DocumentProperties> = {};
        if (previous.parentId !== note.parentId) properties.parentId = note.parentId;
        if (previous.cover !== note.cover) properties.cover = note.cover;
        if (previous.tags !== note.tags) properties.tags = note.tags;
        if (!Object.keys(properties).length) {
          session.confirmed = note;
          setStatus("saved");
          return true;
        }
        await updateProperties({ noteId: note._id, parentId: previous.parentId, properties });
        session.confirmed = note;
      }
    } catch {
      if (activeSession() === session) {
        setStatus("error");
        toast.error("保存失败，草稿已保留");
      }
    } finally {
      session.pending = undefined;
    }
    return false;
  };

  /** 所有创建入口复用同一个在途请求，已成功创建时只需提交属性差异。 */
  const save = (session: DraftSession): Promise<boolean> => {
    if (!session.pending) {
      if (session.confirmed === session.note) return Promise.resolve(true);
      setStatus("saving");
      session.pending = Promise.resolve().then(() => persist(session));
    }
    return session.pending;
  };

  const updateDocumentProperties = (properties: Partial<DocumentProperties>): void => {
    const session = activeSession();
    if (!session) return;
    session.note = { ...session.note, ...properties };
    setDraftNote(session.note);
    void save(session);
  };

  const selectParent = (parent: Note | null): void => {
    const session = activeSession();
    if (!session) return;
    setTargetPickerOpen(false);
    const parentId = parent?._id ?? null;
    if (parentId === session.note.parentId) return;
    setTargetNote(parent);
    updateDocumentProperties({ parentId });
  };

  const syncTitle = (value: string): void => {
    const session = activeSession();
    if (!session || !draft || value === title) return;
    setTitle(value);
    draft.edit("title", value.trim() ? value : DEFAULT_DRAFT_TITLE);
    void save(session);
  };

  const syncContent = (value: string): void => {
    const session = activeSession();
    if (!session || !draft || value === draft.content) return;
    draft.edit("content", value);
    void save(session);
  };

  /** 共享编辑队列会在新输入时解除失败标记，按未确认值重试并保留正文版本校验。 */
  const retry = (): void => {
    const session = activeSession();
    if (!session || !draft) return;
    if (draft.status === "error") {
      if (draft.pending.title !== undefined) draft.edit("title", draft.pending.title);
      if (draft.pending.content !== undefined) draft.edit("content", draft.pending.content);
    }
    void save(session);
    void draft.flush();
  };

  /** 关闭空白草稿不创建；完整页接管前等待目录与属性提交，失败时保留输入。 */
  const submitDraft = async ({ onCreated, onSubmitted }: SubmitDraftOptions): Promise<void> => {
    const session = activeSession();
    if (!session || session.finishing) return;
    if (!onCreated && (status === "error" || draft?.status === "error")) {
      setHidden(true);
      setTargetPickerOpen(false);
      onSubmitted();
      return;
    }
    session.finishing = true;
    try {
      if (onCreated || session.pending || session.confirmed || status !== "idle") {
        if (!(await save(session)) || activeSession() !== session) return;
        await draft?.flush();
        while (session.pending) {
          if (!(await session.pending)) return;
        }
        if (activeSession() !== session) return;
        if (session.confirmed !== session.note || (!onCreated && draft?.status === "error")) return;
        onCreated?.(session.note);
      } else {
        session.resolveCreation(false);
      }
      current.current = null;
      setTargetPickerOpen(false);
      setDraftNote(null);
      setCreation(undefined);
      setTargetNote(null);
      onSubmitted();
    } finally {
      session.finishing = false;
    }
  };

  const saveStatus = status === "saved" && draft && draft.status !== "idle" ? draft.status : status;
  return {
    createDraftNote,
    creating,
    content: draft?.content ?? "",
    ready: Boolean(draft),
    saveStatus,
    draftNote: hidden ? null : draftNote,
    retry,
    selectParent,
    setTargetPickerOpen,
    submitDraft,
    syncContent,
    syncTitle,
    updateDocumentProperties,
    targetNote,
    targetPickerOpen,
    title,
  };
}
