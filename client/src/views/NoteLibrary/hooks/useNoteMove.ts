import type { Note } from "@/api/note";
import { toast } from "@/components/ui/toast";
import type { AuthSession } from "@/lib/auth/auth-client";
import { isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import { collectBlockedMoveTargetIds } from "@/lib/note/hierarchy";
import {
  getNoteCascadeIds,
  getRecentTargetNotes,
  getTopLevelSelectedNotes,
} from "@/lib/note/library";
import { updateNotePropertiesAtom } from "@/store/atom/note/noteMutationAtom";
import { useAtomValue } from "jotai";
import { useMemo, useState } from "react";

interface MoveOptions {
  notes: Note[];
  recentNotes: Note[];
  refetch: () => Promise<unknown>;
  removeFromSelection: (ids: ReadonlySet<string>) => void;
}

interface PendingMove {
  session: AuthSession;
  roots: Note[];
}

/** 目标选择器只在有待移动笔记时打开。 */
export interface NoteMove {
  isOpen: boolean;
  moving: boolean;
  targets: Note[];
  blockedIds: Set<string>;
  open: (notes: Note[]) => void;
  close: () => void;
  moveTo: (target: Note) => Promise<void>;
}

/**
 * 把账号与本次移动的笔记绑定，关闭选择器时一起释放。
 * @param options 目录、最近使用的目标、刷新和勾选清理方法。
 * @returns 移动选择器的状态和操作。
 */
export function useNoteMove({
  notes,
  recentNotes,
  refetch,
  removeFromSelection,
}: MoveOptions): NoteMove {
  const [pending, setPending] = useState<PendingMove | null>(null);
  const { mutateAsync: updateNote, isPending: moving } = useAtomValue(updateNotePropertiesAtom);
  const targets = useMemo(() => getRecentTargetNotes(recentNotes, notes), [notes, recentNotes]);
  const blockedIds = useMemo(
    () => (pending ? collectBlockedMoveTargetIds(pending.roots, notes) : new Set<string>()),
    [notes, pending],
  );

  /** 父级会携带子树移动，避免重复提交子笔记。 */
  const open = (candidates: Note[]): void => {
    if (moving || !candidates.length) return;
    setPending({ session: requireSession(), roots: getTopLevelSelectedNotes(candidates, notes) });
  };

  /** 失败时保留待移动对象，允许重新选择目标。 */
  const moveTo = async (target: Note): Promise<void> => {
    if (moving || !pending || !isCurrentSession(pending.session)) return;
    if (blockedIds.has(target._id)) {
      toast.warning("不能移动到所选笔记或其子级");
      return;
    }

    const completed: string[] = [];
    try {
      for (const note of pending.roots) {
        await updateNote({
          noteId: note._id,
          parentId: note.parentId,
          properties: { parentId: target._id },
        });
        if (!isCurrentSession(pending.session)) return;
        completed.push(note._id);
      }
    } catch (error) {
      if (!isCurrentSession(pending.session)) return;
      if (completed.length) {
        // 按目录顺序逐项提交，遇到失败后只保留尚未完成的部分。
        const remaining = pending.roots.slice(completed.length);
        removeFromSelection(new Set(getNoteCascadeIds(completed, notes)));
        setPending((current) => (current === pending ? { ...pending, roots: remaining } : current));
        toast.error(`部分笔记已移动，还有 ${remaining.length} 个项目待重试`);
        return;
      }
      toast.error(error instanceof Error ? error.message : "移动失败，请确认目标位置后重试");
      return;
    }

    removeFromSelection(blockedIds);
    setPending(null);
    toast.success("移动成功");
    await refetch();
  };

  return {
    isOpen: pending !== null,
    moving,
    targets,
    blockedIds,
    open,
    close: () => setPending(null),
    moveTo,
  };
}
