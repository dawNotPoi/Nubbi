import { updateNoteProperties, type Note } from "@/api/note";
import { toast } from "@/components/ui/toast";
import { assertCurrentSession, isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import { patchNoteAcrossCaches } from "@/lib/note/cache";
import { noteKeys } from "@/lib/note/keys";
import { tagListQueryKey } from "@/store/atom/tagAtom";
import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query";

interface NoteTagSelection {
  pendingTags: string[] | undefined;
  failedTags: string[] | undefined;
  saveTags: (tags: string[]) => void;
}

/**
 * 用最新待保存的选择展示标签，查询缓存只记录已确认的标签。
 * @param ownerId 笔记所属账号。
 * @param noteId 当前笔记 ID。
 * @returns 待保存的标签与按笔记串行提交的入口。
 */
export function useNoteTagSelection(ownerId: string, noteId: string | undefined): NoteTagSelection {
  const client = useQueryClient();
  const key = [...noteKeys.detail(ownerId, noteId ?? ""), "save-tags"];
  const pending = useMutationState({
    filters: { mutationKey: key, exact: true, status: "pending" },
    select: (mutation) => mutation.state.variables as string[],
  });
  const auth = requireSession();
  const { mutate, isError, variables } = useMutation({
    mutationKey: key,
    scope: { id: JSON.stringify(key) },
    mutationFn: async (tags: string[]) => {
      assertCurrentSession(auth);
      if (!noteId) throw new Error("缺少笔记 ID");
      return updateNoteProperties(noteId, { tags });
    },
    onSuccess: (note, tags) => {
      if (!noteId || !isCurrentSession(auth)) return;
      const detailKey = noteKeys.detail(ownerId, noteId);
      void client.cancelQueries({ queryKey: detailKey, exact: true });
      const parentId = client.getQueryData<Note>(detailKey)?.parentId ?? note.parentId;
      patchNoteAcrossCaches(client, ownerId, parentId, noteId, {
        tags,
        ...(note.updatedAt && { updatedAt: note.updatedAt }),
      });
      void client.invalidateQueries({ queryKey: noteKeys.allLists(ownerId) });
      void client.invalidateQueries({ queryKey: noteKeys.recent(ownerId) });
      if (tags.length) void client.invalidateQueries({ queryKey: tagListQueryKey(ownerId) });
    },
    onError: () => {
      if (isCurrentSession(auth)) toast.error("标签保存失败，请重试");
    },
  });
  return {
    pendingTags: pending[pending.length - 1],
    failedTags: isError ? variables : undefined,
    saveTags: mutate,
  };
}
