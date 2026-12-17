import { newNote, type Note } from "@/api/note";
import { notifyNoteRecycled } from "@/components/note/notifyNoteRecycled";
import { toast } from "@/components/ui/toast";
import { isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import {
  createNoteAtom,
  deleteSingleNoteAtom,
  updateNotePropertiesAtom,
} from "@/store/atom/note/noteMutationAtom";
import { routes } from "@/utils/routes";
import { useAtomValue } from "jotai";
import { useNavigate } from "react-router-dom";
import { getNoteActionScope } from "../model/noteActionScope";
import { useConfirmation } from "@/hooks/useConfirmation";

interface ActionOptions {
  notes: Note[];
  visibleIds: string[];
  owner: string;
  isMobile: boolean;
  refetch: () => Promise<unknown>;
  removeFromSelection: (ids: ReadonlySet<string>) => void;
}

/** 页头、列表行和批量栏共享的笔记操作。 */
export interface NoteLibraryActions {
  canCreate: boolean;
  creating: boolean;
  createAndOpen: () => Promise<void>;
  openNote: (note: Note) => void;
  renameNote: (note: Note, title: string) => Promise<void>;
  confirmRecycle: (notes: Note[]) => void;
}

/**
 * 统一笔记写入后的导航、反馈及账号切换保护。
 * @param options 当前账号、完整目录、可见范围和操作完成后的清理方法。
 * @returns 打开、创建、重命名与回收操作。
 */
export function useNoteLibraryActions({
  notes,
  visibleIds,
  owner,
  isMobile,
  refetch,
  removeFromSelection,
}: ActionOptions): NoteLibraryActions {
  const { mutateAsync: createNote, isPending: creating } = useAtomValue(createNoteAtom);
  const { mutateAsync: deleteNote } = useAtomValue(deleteSingleNoteAtom);
  const { mutateAsync: updateNote } = useAtomValue(updateNotePropertiesAtom);
  const navigate = useNavigate();
  const confirm = useConfirmation();

  /** 在当前工作区打开完整编辑页。 */
  const openNote = (note: Note): void => {
    void navigate(routes.note(note._id));
  };

  /** 页头与空目录共用入口，写入成功且账号未切换时才打开编辑器。 */
  const createAndOpen = async (): Promise<void> => {
    if (!owner || creating) return;
    const session = requireSession();
    const createdAt = new Date().toISOString();
    const draft = newNote({ createdAt, parentId: null, updatedAt: createdAt });
    try {
      const createdNote = await createNote({ note: draft });
      if (isCurrentSession(session)) openNote(createdNote);
    } catch {
      if (isCurrentSession(session)) toast.error("新建笔记失败，请稍后重试");
    }
  };

  /** 原位重命名沿用笔记属性更新和缓存同步。 */
  const renameNote = async (note: Note, title: string): Promise<void> => {
    const session = requireSession();
    try {
      await updateNote({
        noteId: note._id,
        parentId: note.parentId,
        properties: { title },
      });
    } catch (error) {
      if (!isCurrentSession(session)) return;
      toast.error(error instanceof Error ? error.message : "重命名失败，请稍后重试");
    }
  };

  /** 单行与批量回收使用同一确认流程，折叠、筛选隐藏的笔记也计入范围。 */
  const confirmRecycle = (targets: Note[]): void => {
    if (!targets.length) return;
    const session = requireSession();
    const scope = getNoteActionScope(targets, notes, isMobile ? undefined : visibleIds);
    // 确认框失败后允许原地重试，仅重发仍未完成的子树。
    const remaining = new Set(scope.roots);
    confirm({
      title: "移入回收站？",
      content: `${scope.description}将移入回收站，之后可从笔记库恢复。`,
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
          if (!isCurrentSession(session)) return;
          if (remaining.size < scope.roots.length) {
            toast.error(`部分笔记已移入回收站，还有 ${remaining.size} 个项目待重试`);
            await refetch();
          } else {
            toast.error("移入回收站失败，请稍后重试");
          }
          throw error;
        }

        removeFromSelection(scope.affectedIds);
        if (isMobile) toast.success("已移入回收站");
        else notifyNoteRecycled(navigate, session, scope.affectedIds.size);
        await refetch();
      },
    });
  };

  return {
    canCreate: Boolean(owner),
    creating,
    createAndOpen,
    openNote,
    renameNote,
    confirmRecycle,
  };
}
