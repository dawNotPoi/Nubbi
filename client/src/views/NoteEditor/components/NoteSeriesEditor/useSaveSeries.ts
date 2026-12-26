import { updateNoteSeries, type Note } from "@/api/note";
import { assertCurrentSession, isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import { patchNoteAcrossCaches } from "@/lib/note/cache";
import { noteKeys } from "@/lib/note/keys";
import type { NoteMetaEntry, UpdateNoteSeriesBody } from "@shared/contracts/note";
import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";

type Series = UpdateNoteSeriesBody["series"];

/**
 * 保存成功后只刷新属性与列表，正文、草稿和发布开关保持原来的状态。
 * @param note 目标笔记与其目录。
 * @returns 保存操作与错误、等待状态。
 */
export function useSaveSeries(
  note: Pick<Note, "_id" | "parentId">,
): UseMutationResult<NoteMetaEntry[], Error, Series> {
  const client = useQueryClient();
  const session = requireSession();
  const owner = session.user.id;
  return useMutation({
    scope: { id: JSON.stringify(["note-properties", owner, note._id]) },
    mutationFn: (series: Series) => {
      assertCurrentSession(session);
      return updateNoteSeries({ noteId: note._id, series });
    },
    onSuccess: async (meta) => {
      if (!isCurrentSession(session)) return;
      await client.cancelQueries({ queryKey: noteKeys.detail(owner, note._id), exact: true });
      if (!isCurrentSession(session)) return;
      patchNoteAcrossCaches(client, owner, note.parentId, note._id, { meta });
      void client.invalidateQueries({ queryKey: noteKeys.allLists(owner) });
      void client.invalidateQueries({ queryKey: noteKeys.recent(owner) });
    },
  });
}
