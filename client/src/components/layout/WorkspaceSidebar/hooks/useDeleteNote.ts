import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import type { NotePathItem } from "@shared/contracts/note";
import { notifyNoteRecycled } from "@/components/note/notifyNoteRecycled";
import { noteKeys } from "@/lib/note/keys";
import type { DeleteNoteVariables } from "@/lib/note/types";
import { deleteSingleNoteAtom } from "@/store/atom/note/noteMutationAtom";
import { routes } from "@/utils/routes";
import { useQueryClient } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";

type DeleteNoteCallbacks = {
  onError?: (error: unknown) => void;
  onSuccess?: () => void;
};

type DeleteNoteAction = (variables: DeleteNoteVariables, callbacks?: DeleteNoteCallbacks) => void;

/**
 * @returns 侧栏按钮与拖放共用的移入回收站操作，保留当前笔记被移除后的导航。
 */
export const useDeleteNote = (): DeleteNoteAction => {
  const { Id: activeNoteId } = useParams();
  const { mutate } = useAtomValue(deleteSingleNoteAtom);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const ownerId = requireSession().user.id;

  return useCallback(
    (variables, callbacks) => {
      const authSession = requireSession();
      const ancestors = activeNoteId
        ? queryClient.getQueryData<NotePathItem[]>(noteKeys.ancestors(ownerId, activeNoteId))
        : undefined;
      const shouldReturnHome =
        activeNoteId === variables.noteId ||
        ancestors?.some((ancestor) => ancestor._id === variables.noteId);

      mutate(variables, {
        onError: (error) => {
          if (!isCurrentSession(authSession)) return;
          callbacks?.onError?.(error);
        },
        onSuccess: () => {
          if (!isCurrentSession(authSession)) return;
          callbacks?.onSuccess?.();
          if (!isCurrentSession(authSession)) return;
          notifyNoteRecycled(navigate, authSession);
          if (shouldReturnHome) {
            navigate(routes.home, { replace: true });
          }
        },
      });
    },
    [activeNoteId, mutate, navigate, ownerId, queryClient],
  );
};
