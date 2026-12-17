import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { type Note } from "@/api/note";
import { collectBlockedMoveTargetIds } from "@/lib/note/hierarchy";
import { useDeleteNote } from "../../hooks/useDeleteNote";
import { noteKeys } from "@/lib/note/keys";
import { updateNoteExpansionAtom } from "@/store/atom/note/noteAtom";
import { updateNotePropertiesAtom } from "@/store/atom/note/noteMutationAtom";
import {
  CollisionDetection,
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  MeasuringStrategy,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useQueryClient } from "@tanstack/react-query";
import { toast as message } from "@/components/ui/toast";
import { useAtomValue, useSetAtom } from "jotai";
import { type PropsWithChildren, type ReactElement, useState } from "react";
import { NoteDragPreview } from "./NoteDragPreview";
import { NoteDndContext } from "../../noteDragContext";
import {
  IDLE_NOTE_DND_STATE,
  TRASH_DROP_ID,
  type NoteDndState,
  type NoteDragData,
  type NoteDropData,
} from "../../model/noteDrag";

/** 回收站落点与目录重叠时优先处理回收，避免误移动。 */
const detectDropTarget: CollisionDetection = (args) => {
  const collisions = pointerWithin(args);
  const trashCollision = collisions.find(({ id }) => id === TRASH_DROP_ID);
  return trashCollision ? [trashCollision] : collisions;
};

/**
 * 指针移动超过 8px 后开始拖动，笔记树与临时回收站共用拖放状态。
 * @param props 侧栏中的目录、根级和回收站落点。
 * @returns 统一处理移动、回收与取消的拖放上下文。
 */
export default function NoteDndProvider({ children }: PropsWithChildren): ReactElement {
  const queryClient = useQueryClient();
  const ownerId = requireSession().user.id;
  const { mutate: updateNoteProperties } = useAtomValue(updateNotePropertiesAtom);
  const deleteNote = useDeleteNote();
  const updateExpansion = useSetAtom(updateNoteExpansionAtom);
  const [state, setState] = useState<NoteDndState>(IDLE_NOTE_DND_STATE);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  /** 取消或完成后收起临时落点。 */
  const resetState = (): void => {
    setState(IDLE_NOTE_DND_STATE);
  };

  /**
   * @param event 拖动起点，依据已加载的笔记树排除自身及后代。
   * @returns 无返回值。
   */
  const handleDragStart = ({ active }: DragStartEvent): void => {
    const dragData = active.data.current as NoteDragData | undefined;
    if (dragData?.type !== "note") return;

    const loadedNotes = queryClient
      .getQueriesData<Note[]>({ queryKey: noteKeys.treeRoot(ownerId) })
      .flatMap(([, notes]) => notes ?? []);
    setState({
      activeNote: dragData.note,
      blockedIds: collectBlockedMoveTargetIds([dragData.note], loadedNotes),
    });
  };

  /**
   * @param event 拖动来源与释放位置，空落点仅取消拖动。
   * @returns 无返回值。
   */
  const handleDragEnd = ({ active, over }: DragEndEvent): void => {
    const dragData = active.data.current as NoteDragData | undefined;
    const { blockedIds } = state;
    resetState();
    if (dragData?.type !== "note" || !over) return;

    const authSession = requireSession();
    const note = dragData.note;
    const currentParentId = note.parentId ?? null;

    if (over.id === TRASH_DROP_ID) {
      deleteNote(
        { noteId: note._id, parentId: currentParentId },
        {
          onError: () => {
            if (!isCurrentSession(authSession)) return;
            message.error("删除失败，请稍后重试");
          },
        },
      );
      return;
    }

    const dropData = over.data.current as NoteDropData | undefined;
    if (!dropData) return;
    const targetParentId = dropData.type === "note" ? dropData.note._id : null;

    if (targetParentId === currentParentId) return;
    if (targetParentId && blockedIds.has(targetParentId)) {
      message.warning("不能移动到自身或其子级");
      return;
    }

    if (targetParentId) {
      updateExpansion(targetParentId, "expand");
    }
    updateNoteProperties(
      {
        noteId: note._id,
        parentId: currentParentId,
        properties: { parentId: targetParentId },
      },
      {
        onError: (error) => {
          if (!isCurrentSession(authSession)) return;
          message.error(error instanceof Error ? error.message : "移动失败，请稍后重试");
        },
      },
    );
  };

  return (
    <NoteDndContext.Provider value={state}>
      <DndContext
        collisionDetection={detectDropTarget}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        onDragCancel={resetState}
        onDragEnd={handleDragEnd}
        onDragStart={handleDragStart}
        sensors={sensors}
      >
        {children}
        <DragOverlay dropAnimation={null}>
          {state.activeNote ? <NoteDragPreview note={state.activeNote} /> : null}
        </DragOverlay>
      </DndContext>
    </NoteDndContext.Provider>
  );
}
