import type { AuthSession } from "@/lib/auth/auth-client";
import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import {
  getTrashNotes,
  purgeNote,
  restoreNote,
  type Note,
} from "@/api/note";
import { queryClient } from "@/utils/queryClient";
import { noteKeys } from "@/lib/note/keys";
import { atomWithMutation, atomWithQuery } from "jotai-tanstack-query";

/** @param ownerId 当前账号 ID。@returns 当前账号的回收站 key。 */
const trashQueryKey = (ownerId: string) =>
  [...noteKeys.lists(ownerId), "trash"] as const;

/**
 * 回收站笔记列表查询 atom。
 * 分页拉取全部回收站笔记，按 _id 去重。
 */
export const trashNoteAtom = atomWithQuery(() => {
  const authSession = requireSession();
  return {
  queryKey: trashQueryKey(authSession.user.id),
  queryFn: async () => {
    const notesById = new Map<string, Note>();
    const pageSize = 50;
    let offset = 0;

    while (true) {
      const response = await getTrashNotes({ limit: pageSize, offset });
      const page = response.data;
      page.items.forEach((note) => notesById.set(note._id, note));

      if (!page.hasMore) return [...notesById.values()];
      if (page.nextOffset === null || page.nextOffset <= offset) {
        throw new Error("Invalid trash pagination response");
      }
      offset = page.nextOffset;
    }
  },
  };
});

/** 恢复/清空后统一失效笔记相关缓存 */
const invalidateNoteQueries = (authSession: AuthSession): void => {
  queryClient.invalidateQueries({ queryKey: noteKeys.lists(authSession.user.id) });
  queryClient.invalidateQueries({ queryKey: noteKeys.recent(authSession.user.id) });
  queryClient.invalidateQueries({ queryKey: trashQueryKey(authSession.user.id) });
};

/** 恢复回收站笔记 mutation */
export const restoreNoteAtom = atomWithMutation(() => ({
  mutationFn: ({ noteId }: { noteId: string }) => restoreNote(noteId),
  onMutate: () => ({ authSession: requireSession() }),
  onSuccess: (_response, _variables, context) => {
    if (context && isCurrentSession(context.authSession)) {
      invalidateNoteQueries(context.authSession);
    }
  },
}));

/** 彻底删除回收站笔记 mutation */
export const purgeNoteAtom = atomWithMutation(() => ({
  mutationFn: ({ noteId }: { noteId: string }) => purgeNote(noteId),
  onMutate: () => ({ authSession: requireSession() }),
  onSuccess: (_response, _variables, context) => {
    if (context && isCurrentSession(context.authSession)) {
      invalidateNoteQueries(context.authSession);
    }
  },
}));
