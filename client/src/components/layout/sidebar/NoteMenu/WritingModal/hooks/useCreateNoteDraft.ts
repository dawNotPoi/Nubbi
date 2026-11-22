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
import { debounceWithControls } from "@/utils/common";
import { useAtomValue } from "jotai";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type SubmitDraftOptions = {
  onCreated?: (note: NoteWithContent) => void;
  onSubmitted?: () => void;
};

type UseCreateNoteDraftOptions = {
  parent: Note;
};

const DEFAULT_DRAFT_TITLE = "未命名文档";

const normalizeDraftTitle = (title: string) =>
  title.trim() ? title : DEFAULT_DRAFT_TITLE;

export const useCreateNoteDraft = ({ parent }: UseCreateNoteDraftOptions) => {
  const [targetNote, setTargetNote] = useState<Note | null>(parent);
  const [targetPickerOpen, setTargetPickerOpen] = useState(false);
  const [draftNote, setDraftNote] = useState<NoteWithContent | null>(null);
  const [title, setTitleState] = useState("");
  const [content, setContentState] = useState("");
  const titleRef = useRef("");
  const contentRef = useRef("");
  const draftNoteRef = useRef<NoteWithContent | null>(null);
  const draftSessionRef = useRef<AuthSession | null>(null);
  const createdNoteIdsRef = useRef(new Set<string>());
  const pendingContentSaveRef = useRef(new Map<string, string>());
  const pendingTitleSaveRef = useRef(
    new Map<string, { parentId?: string | null; title: string }>(),
  );
  const targetChangedByUserRef = useRef(false);
  const createNoteMutation = useAtomValue(createNoteAtom);
  const contentMutation = useAtomValue(updateNoteContentAtom);
  const propertiesMutation = useAtomValue(updateNotePropertiesAtom);
  const createNoteRef = useRef(createNoteMutation.mutate);
  const updateContentRef = useRef(contentMutation.mutate);
  const updatePropertiesRef = useRef(propertiesMutation.mutate);
  const resolvedTargetNote = targetChangedByUserRef.current
    ? targetNote
    : parent;

  useEffect(() => {
    createNoteRef.current = createNoteMutation.mutate;
  }, [createNoteMutation.mutate]);

  useEffect(() => {
    updateContentRef.current = contentMutation.mutate;
  }, [contentMutation.mutate]);

  useEffect(() => {
    updatePropertiesRef.current = propertiesMutation.mutate;
  }, [propertiesMutation.mutate]);

  const debouncedUpdateTitle = useMemo(
    () =>
      debounceWithControls(
        (
          noteId: string,
          parentId: string | null | undefined,
          nextTitle: string,
          authSession: AuthSession,
        ) => {
          if (!isCurrentSession(authSession)) return;
          if (!createdNoteIdsRef.current.has(noteId)) {
            pendingTitleSaveRef.current.set(noteId, {
              parentId,
              title: nextTitle,
            });
            return;
          }

          updatePropertiesRef.current({
            noteId,
            parentId,
            properties: { title: nextTitle },
          });
        },
        300,
      ),
    [],
  );

  const debouncedUpdateContent = useMemo(
    () =>
      debounceWithControls((
        noteId: string,
        nextContent: string,
        authSession: AuthSession,
      ) => {
        if (!isCurrentSession(authSession)) return;
        if (!createdNoteIdsRef.current.has(noteId)) {
          pendingContentSaveRef.current.set(noteId, nextContent);
          return;
        }

        updateContentRef.current({
          content: nextContent,
          noteId,
        });
      }, 800),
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

  useEffect(() => {
    if (targetChangedByUserRef.current) return;
    setTargetNote(parent);
  }, [parent]);

  const resetDraft = useCallback(() => {
    const currentDraftNoteId = draftNoteRef.current?._id;

    debouncedUpdateTitle.flush();
    debouncedUpdateContent.flush();
    titleRef.current = "";
    contentRef.current = "";
    draftNoteRef.current = null;
    draftSessionRef.current = null;
    if (currentDraftNoteId) {
      createdNoteIdsRef.current.delete(currentDraftNoteId);
    }
    targetChangedByUserRef.current = false;
    setTargetPickerOpen(false);
    setDraftNote(null);
    setTitleState("");
    setContentState("");
    setTargetNote(parent);
  }, [debouncedUpdateContent, debouncedUpdateTitle, parent]);

  const createDraftNote = useCallback(() => {
    if (draftNoteRef.current) {
      return draftSessionRef.current && isCurrentSession(draftSessionRef.current)
        ? draftNoteRef.current
        : null;
    }

    const authSession = requireSession();
    const note = newNote({
      content: contentRef.current,
      parentId: resolvedTargetNote?._id,
      title: normalizeDraftTitle(titleRef.current),
    });

    draftNoteRef.current = note;
    draftSessionRef.current = authSession;
    setDraftNote(note);
    createdNoteIdsRef.current.delete(note._id);
    createNoteRef.current(
      { note },
      {
        onError: () => {
          if (!isCurrentSession(authSession)) return;
          createdNoteIdsRef.current.delete(note._id);
          pendingContentSaveRef.current.delete(note._id);
          pendingTitleSaveRef.current.delete(note._id);
        },
        onSuccess: () => {
          if (!isCurrentSession(authSession)) return;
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
        },
      },
    );

    return note;
  }, [resolvedTargetNote]);

  const selectParent = (nextParent: Note) => {
    const currentNote = draftNoteRef.current;
    const authSession = draftSessionRef.current;
    if (currentNote && (!authSession || !isCurrentSession(authSession))) return;

    targetChangedByUserRef.current = true;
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
    debouncedUpdateTitle(
      currentNote._id,
      currentNote.parentId,
      nextDraftTitle,
      authSession,
    );
  };

  const syncContent = (nextContent: string) => {
    const currentNote = draftNoteRef.current;
    const authSession = draftSessionRef.current;
    if (currentNote && (!authSession || !isCurrentSession(authSession))) return;

    contentRef.current = nextContent;
    setContentState(nextContent);

    if (!currentNote || !authSession) return;

    debouncedUpdateContent(currentNote._id, nextContent, authSession);
  };

  const submitDraft = ({ onCreated, onSubmitted }: SubmitDraftOptions = {}) => {
    const note = createDraftNote();
    const authSession = draftSessionRef.current;
    if (!note || !authSession || !isCurrentSession(authSession)) return;

    debouncedUpdateTitle.flush();
    debouncedUpdateContent.flush();
    onCreated?.(note);
    if (!isCurrentSession(authSession)) return;
    resetDraft();
    onSubmitted?.();
  };

  return {
    createDraftNote,
    content,
    draftNote,
    resetDraft,
    selectParent,
    setTargetPickerOpen,
    submitDraft,
    syncContent,
    syncTitle,
    targetNote: resolvedTargetNote,
    targetPickerOpen,
    title,
  };
};
