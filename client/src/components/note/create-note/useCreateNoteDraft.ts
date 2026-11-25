import type { AuthSession } from "@/lib/auth/auth-client";
import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { newNote, type Note, type NoteWithContent } from "@/api/note";
import {
  createNoteAtom,
  updateNoteContentAtom,
  updateNotePropertiesAtom,
} from "@/store/atom/note/noteMutationAtom";
import { patchNoteAcrossCaches } from "@/lib/note/cache";
import { queryClient } from "@/utils/queryClient";
import { toast } from "@/components/ui/toast";
import { debounceWithControls } from "@/utils/common";
import { useAtomValue } from "jotai";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type SubmitDraftOptions = {
  onCreated?: (note: NoteWithContent) => void;
  onSubmitted?: () => void;
};

type UseCreateNoteDraftOptions = {
  parent: Note | null;
};

type DocumentProperties = Pick<Note, "cover" | "tags">;

const DEFAULT_DRAFT_TITLE = "未命名文档";

const normalizeDraftTitle = (title: string) =>
  title.trim() ? title : DEFAULT_DRAFT_TITLE;

/**
 * 管理笔记弹窗的草稿、存放位置及延迟保存。
 * @param options 初始父笔记，空值表示账号根目录。
 * @returns 草稿状态与创建、编辑、关闭操作。
 */
export const useCreateNoteDraft = ({ parent }: UseCreateNoteDraftOptions) => {
  const [targetNote, setTargetNote] = useState<Note | null>(null);
  const [targetPickerOpen, setTargetPickerOpen] = useState(false);
  const [draftNote, setDraftNote] = useState<NoteWithContent | null>(null);
  const [title, setTitleState] = useState("");
  const [content, setContentState] = useState("");
  const titleRef = useRef("");
  const contentRef = useRef("");
  const draftNoteRef = useRef<NoteWithContent | null>(null);
  const draftSessionRef = useRef<AuthSession | null>(null);
  const documentSaveRef = useRef<{
    confirmed: DocumentProperties;
    pending: Promise<boolean>;
  } | null>(null);
  const createdNoteIdsRef = useRef(new Set<string>());
  const pendingContentSaveRef = useRef(new Map<string, string>());
  const pendingTitleSaveRef = useRef(
    new Map<string, { parentId?: string | null; title: string }>(),
  );
  const createNoteMutation = useAtomValue(createNoteAtom);
  const contentMutation = useAtomValue(updateNoteContentAtom);
  const propertiesMutation = useAtomValue(updateNotePropertiesAtom);
  const updateContentRef = useRef(contentMutation.mutate);
  const updatePropertiesRef = useRef(propertiesMutation.mutate);
  const resolvedTargetNote = targetNote ?? parent;

  useEffect(() => {
    updateContentRef.current = contentMutation.mutate;
  }, [contentMutation.mutate]);

  useEffect(() => {
    updatePropertiesRef.current = propertiesMutation.mutate;
  }, [propertiesMutation.mutate]);

  const debouncedUpdateTitle = useMemo(
    () => debounceWithControls((save: () => void) => save(), 300),
    [],
  );

  const debouncedUpdateContent = useMemo(
    () => debounceWithControls((save: () => void) => save(), 800),
    [],
  );

  useEffect(() => {
    return () => {
      debouncedUpdateTitle.flush();
      debouncedUpdateContent.flush();
    };
  }, [debouncedUpdateContent, debouncedUpdateTitle]);

  useEffect(() => {
    titleRef.current = title;
  }, [title]);

  useEffect(() => {
    contentRef.current = content;
  }, [content]);

  const resetDraft = useCallback(() => {
    const currentDraftNoteId = draftNoteRef.current?._id;

    debouncedUpdateTitle.flush();
    debouncedUpdateContent.flush();
    titleRef.current = "";
    contentRef.current = "";
    draftNoteRef.current = null;
    draftSessionRef.current = null;
    documentSaveRef.current = null;
    if (currentDraftNoteId) {
      createdNoteIdsRef.current.delete(currentDraftNoteId);
    }
    setTargetPickerOpen(false);
    setDraftNote(null);
    setTitleState("");
    setContentState("");
    setTargetNote(null);
  }, [debouncedUpdateContent, debouncedUpdateTitle]);

  /** 创建请求同时决定该草稿何时可以写入封面与标签。 */
  const createDraftNote = () => {
    if (draftNoteRef.current) {
      return draftSessionRef.current && isCurrentSession(draftSessionRef.current)
        ? draftNoteRef.current
        : null;
    }

    const authSession = requireSession();
    const note = newNote({
      content: contentRef.current,
      parentId: resolvedTargetNote?._id ?? null,
      title: normalizeDraftTitle(titleRef.current),
    });

    draftNoteRef.current = note;
    draftSessionRef.current = authSession;
    setDraftNote(note);
    createdNoteIdsRef.current.delete(note._id);
    const created = createNoteMutation.mutateAsync({ note }).then(
      () => {
        if (!isCurrentSession(authSession)) return false;
        createdNoteIdsRef.current.add(note._id);

        const pendingTitle = pendingTitleSaveRef.current.get(note._id);
        if (pendingTitle !== undefined) {
          pendingTitleSaveRef.current.delete(note._id);
          updatePropertiesRef.current({
            noteId: note._id,
            parentId: pendingTitle.parentId,
            properties: { title: pendingTitle.title },
          });
        }

        const pendingContent = pendingContentSaveRef.current.get(note._id);
        if (pendingContent != null) {
          pendingContentSaveRef.current.delete(note._id);
          updateContentRef.current({
            content: pendingContent,
            noteId: note._id,
          });
        }

        if (draftNoteRef.current?._id !== note._id) {
          createdNoteIdsRef.current.delete(note._id);
        }
        return true;
      },
      () => {
        pendingContentSaveRef.current.delete(note._id);
        pendingTitleSaveRef.current.delete(note._id);
        if (isCurrentSession(authSession)) toast.error("笔记创建失败");
        return false;
      },
    );
    documentSaveRef.current = { confirmed: { cover: note.cover, tags: note.tags }, pending: created };

    return note;
  };

  /**
   * 先显示用户的编辑，再按本篇草稿的创建与修改顺序持久化。关闭弹窗后仍完成已提交的修改。
   * @param properties 本次更改的封面或标签。
   * @returns 无返回值。
   */
  const updateDocumentProperties = (properties: Partial<DocumentProperties>): void => {
    const note = draftNoteRef.current;
    const session = draftSessionRef.current;
    const save = documentSaveRef.current;
    if (!note || note._id !== draftNote?._id || !session || !save || !isCurrentSession(session)) return;

    const next = { ...note, ...properties };
    draftNoteRef.current = next;
    setDraftNote(next);
    save.pending = save.pending.then(async (created) => {
      if (!created || !isCurrentSession(session)) return false;
      try {
        await propertiesMutation.mutateAsync({ noteId: note._id, parentId: note.parentId, properties });
        Object.assign(save.confirmed, properties);
      } catch {
        if (!isCurrentSession(session)) return false;
        const current = draftNoteRef.current;
        if (current?._id === note._id) {
          const restored = { ...current };
          if (properties.cover !== undefined && current.cover === properties.cover) restored.cover = save.confirmed.cover;
          if (properties.tags !== undefined && current.tags === properties.tags) restored.tags = save.confirmed.tags;
          draftNoteRef.current = restored;
          setDraftNote(restored);
        }
        toast.error("笔记属性保存失败，请重试");
      }
      return true;
    });
  };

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
    updatePropertiesRef.current({
      noteId: currentNote._id,
      parentId: currentNote.parentId,
      properties: { parentId: nextParent._id },
    });
  };

  const syncTitle = (nextTitle: string) => {
    const currentNote = draftNoteRef.current;
    const authSession = draftSessionRef.current;
    if (currentNote && (!authSession || !isCurrentSession(authSession))) return;

    titleRef.current = nextTitle;
    setTitleState(nextTitle);

    if (!currentNote || !authSession) return;

    const nextDraftTitle = normalizeDraftTitle(nextTitle);
    const nextNote = { ...currentNote, title: nextDraftTitle };
    draftNoteRef.current = nextNote;
    setDraftNote(nextNote);
    patchNoteAcrossCaches(
      queryClient,
      authSession.user.id,
      currentNote.parentId,
      currentNote._id,
      { title: nextDraftTitle },
    );
    debouncedUpdateTitle(() => {
      if (!isCurrentSession(authSession)) return;
      const { _id: noteId, parentId } = currentNote;
      if (!createdNoteIdsRef.current.has(noteId)) {
        pendingTitleSaveRef.current.set(noteId, { parentId, title: nextDraftTitle });
        return;
      }
      updatePropertiesRef.current({ noteId, parentId, properties: { title: nextDraftTitle } });
    });
  };

  const syncContent = (nextContent: string) => {
    const currentNote = draftNoteRef.current;
    const authSession = draftSessionRef.current;
    if (currentNote && (!authSession || !isCurrentSession(authSession))) return;

    contentRef.current = nextContent;
    setContentState(nextContent);

    if (!currentNote || !authSession) return;

    debouncedUpdateContent(() => {
      if (!isCurrentSession(authSession)) return;
      if (!createdNoteIdsRef.current.has(currentNote._id)) {
        pendingContentSaveRef.current.set(currentNote._id, nextContent);
        return;
      }
      updateContentRef.current({ noteId: currentNote._id, content: nextContent });
    });
  };

  /** 在完整页面接管前等待当前草稿的封面和标签写入。 */
  const submitDraft = async ({ onCreated, onSubmitted }: SubmitDraftOptions = {}) => {
    const note = createDraftNote();
    const authSession = draftSessionRef.current;
    if (!note || !authSession || !isCurrentSession(authSession)) return;

    debouncedUpdateTitle.flush();
    debouncedUpdateContent.flush();
    const save = documentSaveRef.current;
    if (!save) return;
    let pending: Promise<boolean>;
    do {
      pending = save.pending;
      if (!await pending || !isCurrentSession(authSession) || draftNoteRef.current?._id !== note._id) return;
    } while (pending !== save.pending);
    onCreated?.(draftNoteRef.current);
    if (!isCurrentSession(authSession)) return;
    resetDraft();
    onSubmitted?.();
  };

  return {
    createDraftNote,
    creating: createNoteMutation.isPending,
    content,
    draftNote,
    resetDraft,
    selectParent,
    setTargetPickerOpen,
    submitDraft,
    syncContent,
    syncTitle,
    updateDocumentProperties,
    targetNote: resolvedTargetNote,
    targetPickerOpen,
    title,
  };
};
