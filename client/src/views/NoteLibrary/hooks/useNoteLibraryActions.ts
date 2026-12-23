import { newNote, type Note } from "@/api/note";
import { notifyNoteRecycled } from "@/components/note/notifyNoteRecycled";
import { toast } from "@/components/ui/toast";
import { useRecycleNotes } from "@/hooks/useRecycleNotes";
import { isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import { createNoteAtom, updateNotePropertiesAtom } from "@/store/atom/note/noteMutationAtom";
import { routes } from "@/utils/routes";
import { useAtomValue } from "jotai";
import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getNoteActionScope } from "../model/noteActionScope";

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
  confirmRecycle: (notes: Note[], currentIds?: string[]) => void;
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
  const { mutateAsync: updateNote } = useAtomValue(updateNotePropertiesAtom);
  const navigate = useNavigate();
  const creatingRef = useRef(false);
  const recycle = useRecycleNotes(owner);

  /**
   * 手机端打开和新建共用来源地址，不带入仅消费一次的搜索标记。
   * @param note 已有或刚刚创建的笔记。
   * @returns 无返回值。
   */
  const openNote = (note: Note): void => {
    void navigate(
      routes.note(note._id),
      isMobile ? { state: { mobileReturnTo: routes.noteLib } } : undefined,
    );
  };

  /** 页头与空目录共用入口，写入成功且账号未切换时才打开编辑器。 */
  const createAndOpen = async (): Promise<void> => {
    if (!owner || creating || creatingRef.current) return;
    const session = requireSession();
    const createdAt = new Date().toISOString();
    const draft = newNote({ createdAt, parentId: null, updatedAt: createdAt });
    creatingRef.current = true;
    try {
      const createdNote = await createNote({ note: draft });
      if (isCurrentSession(session)) {
        await navigate(routes.note(createdNote._id), {
          state: { focusNewNoteTitle: true, mobileReturnTo: routes.noteLib },
        });
      }
    } catch {
      if (isCurrentSession(session)) toast.error("新建笔记失败，请稍后重试");
    } finally {
      creatingRef.current = false;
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

  /**
   * @param targets 当前行或本次批量选择的笔记。
   * @param currentIds 发起操作的实际可见范围，默认使用目录行。
   * @returns 无返回值。
   */
  const confirmRecycle = (targets: Note[], currentIds = visibleIds): void => {
    if (!targets.length) return;
    const scope = getNoteActionScope(targets, notes, currentIds);
    recycle({
      roots: scope.roots,
      description: scope.description,
      onPartialSuccess: refetch,
      onSuccess: async (session) => {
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
