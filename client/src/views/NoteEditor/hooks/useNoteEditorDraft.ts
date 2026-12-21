import type { NoteWithContent, UpdateNotePropertiesInput } from "@/api/note";
import { useNoteDraft } from "@/hooks/useNoteDraft";
import type { NoteSaveStatus } from "@/lib/note/types";
import { updateNotePropertiesAtom } from "@/store/atom/note/noteMutationAtom";
import { useAtomValue } from "jotai";
import { useMutation } from "@tanstack/react-query";
import { assertCurrentSession, requireSession } from "@/lib/auth/auth-navigation";

interface NoteEditorDraft {
  headerTitle: string;
  title: string;
  content: string;
  saveStatus: NoteSaveStatus;
  retrySave: () => void;
  isContentReady: boolean;
  canApplyExternalContent: boolean;
  loadRemoteAfterBackup: (content: string) => boolean;
  setContent: (content: string) => void;
  setTitle: (title: string) => void;
  updateProperties: (input: UpdateNotePropertiesInput) => void;
}

/**
 * 将共享草稿与完整页的属性编辑、页眉状态关联。
 * @param options 当前笔记详情、编号和默认标题。
 * @returns 完整页展示值和编辑操作。
 */
export function useNoteEditorDraft({
  data,
  defaultTitle,
  noteId,
}: {
  data?: NoteWithContent | null;
  defaultTitle: string;
  noteId?: string;
}): NoteEditorDraft {
  const draft = useNoteDraft(data && data._id === noteId ? data : undefined);
  const properties = useAtomValue(updateNotePropertiesAtom);
  // 标题也使用公共属性 mutation。单独跟踪本页属性队列，避免标题写入掩盖封面或状态失败。
  const session = requireSession();
  const changes = useMutation({
    scope: { id: JSON.stringify(["note-properties", session.user.id, noteId]) },
    mutationFn: async (input: UpdateNotePropertiesInput) => {
      assertCurrentSession(session);
      if (!data || !noteId) throw new Error("无法更新笔记属性");
      await properties.mutateAsync({ noteId, parentId: data.parentId, properties: input });
    },
  });
  let saveStatus: NoteSaveStatus = draft?.status ?? "idle";
  if (saveStatus !== "conflict" && saveStatus !== "error") {
    if (changes.isError) saveStatus = "error";
    else if (changes.isPending) saveStatus = "saving";
  }

  return {
    headerTitle: draft?.title.trim() || defaultTitle,
    title: draft?.title ?? "",
    content: draft?.content ?? "",
    saveStatus,
    isContentReady: Boolean(draft),
    canApplyExternalContent: draft?.pending.content === undefined,
    loadRemoteAfterBackup: (value: string) => draft?.loadRemoteAfterBackup(value) ?? false,
    setContent: (value: string) => draft?.edit("content", value),
    setTitle: (value: string) => draft?.edit("title", value),
    updateProperties: changes.mutate,
    retrySave: () => {
      if (changes.isError && changes.variables) changes.mutate(changes.variables);
      if (draft?.status !== "error") return;
      // 失败字段默认跳过，重新入队当前值以解除失败标记，沿用原修订号与冲突检查。
      if (draft.pending.title !== undefined) draft.edit("title", draft.pending.title);
      else if (draft.pending.content !== undefined) draft.edit("content", draft.pending.content);
      void draft.flush();
    },
  };
}
