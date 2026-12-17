import type { NoteWithContent, UpdateNotePropertiesInput } from "@/api/note";
import { useNoteDraft } from "@/hooks/useNoteDraft";
import type { NoteSaveStatus } from "@/lib/note/types";
import { updateNotePropertiesAtom } from "@/store/atom/note/noteMutationAtom";
import { useAtomValue } from "jotai";

interface NoteEditorDraft {
  headerTitle: string;
  title: string;
  content: string;
  saveStatus: NoteSaveStatus;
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
  const currentMutation = properties.variables?.noteId === noteId;
  let saveStatus: NoteSaveStatus = draft?.status ?? "idle";
  if (saveStatus !== "conflict" && saveStatus !== "error" && currentMutation) {
    if (properties.isPending) saveStatus = "saving";
    else if (properties.isError && properties.variables?.properties.title === undefined)
      saveStatus = "error";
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
    updateProperties: (input) => {
      if (data && noteId) properties.mutate({ noteId, parentId: data.parentId, properties: input });
    },
  };
}
