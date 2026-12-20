import type { Note } from "@/api/note";
import { toast } from "@/components/ui/toast";
import type { AuthSession } from "@/lib/auth/auth-client";
import { isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import { deleteSingleNoteAtom } from "@/store/atom/note/noteMutationAtom";
import { useAtomValue } from "jotai";
import { useEffect, useRef } from "react";
import { useConfirmation } from "./useConfirmation";

interface RecycleRequest {
  roots: readonly Pick<Note, "_id" | "parentId">[];
  description: string;
  onSuccess: (session: AuthSession) => void | Promise<void>;
  onPartialSuccess?: () => Promise<unknown>;
}

/**
 * 笔记库与完整编辑页共用危险操作确认、会话校验和部分成功后的重试范围。
 * @param scopeId 当前账号或文档标识，离开原视图后不再执行其页面回调。
 * @returns 为指定笔记子树打开回收确认框的动作。
 */
export function useRecycleNotes(scopeId: string): (request: RecycleRequest) => void {
  const { mutateAsync: deleteNote } = useAtomValue(deleteSingleNoteAtom);
  const confirm = useConfirmation(scopeId);
  const activeScope = useRef<string | null>(scopeId);

  useEffect(() => {
    activeScope.current = scopeId;
    return () => {
      activeScope.current = null;
    };
  }, [scopeId]);

  return ({ roots, description, onSuccess, onPartialSuccess }) => {
    if (!roots.length) return;
    const session = requireSession();
    const remaining = new Set(roots);
    confirm({
      title: "移入回收站？",
      content: `${description}将移入回收站，之后可从回收站恢复。`,
      cancelText: "取消",
      okText: "移入回收站",
      danger: true,
      onOk: async () => {
        if (!isCurrentSession(session)) return;
        try {
          for (const note of remaining) {
            await deleteNote({ noteId: note._id, parentId: note.parentId });
            if (!isCurrentSession(session)) return;
            remaining.delete(note);
          }
        } catch (error) {
          if (!isCurrentSession(session) || activeScope.current !== scopeId) return;
          if (remaining.size < roots.length) {
            toast.error(`部分笔记已移入回收站，还有 ${remaining.size} 个项目待重试`);
            await onPartialSuccess?.();
          } else {
            toast.error("移入回收站失败，请稍后重试");
          }
          throw error;
        }
        if (activeScope.current === scopeId) await onSuccess(session);
      },
    });
  };
}
