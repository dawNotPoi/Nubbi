import { Note } from "@/api/note";
import { useDroppable } from "@dnd-kit/core";
import clsx from "clsx";
import { useEffect, useRef } from "react";
import {
  NoteDropData,
  noteDropId,
  useNoteDndState,
} from "./model";

const AUTO_EXPAND_DELAY = 700;

type UseNoteDropTargetOptions = {
  expanded: boolean;
  onExpand: () => void;
};

/**
 * 注册笔记拖放目标，沿用层级限制并在有效悬停时展开目录。
 * @param note 当前目标笔记。
 * @param options 展开状态与展开回调。
 * @returns 拖放节点引用与语义反馈样式。
 */
export function useNoteDropTarget(
  note: Note,
  { expanded, onExpand }: UseNoteDropTargetOptions,
) {
  const { activeNote, blockedIds } = useNoteDndState();
  const blocked = blockedIds.has(note._id);
  const isCurrentParent = (activeNote?.parentId ?? null) === note._id;
  const { isOver, setNodeRef } = useDroppable({
    id: noteDropId(note._id),
    data: { type: "note", note } satisfies NoteDropData,
    disabled: !activeNote,
  });

  const onExpandRef = useRef(onExpand);
  useEffect(() => {
    onExpandRef.current = onExpand;
  }, [onExpand]);

  useEffect(() => {
    if (!isOver || blocked || !note.hasChildren || expanded) return;

    const timer = setTimeout(() => {
      onExpandRef.current();
    }, AUTO_EXPAND_DELAY);
    return () => clearTimeout(timer);
  }, [isOver, blocked, note.hasChildren, expanded]);

  return {
    setNodeRef,
    dropClassName: clsx(
      isOver &&
        !blocked &&
        !isCurrentParent &&
        "nubbi-note-drop-target ring-1 ring-inset ring-focus-ring",
      isOver && blocked && "cursor-not-allowed ring-1 ring-inset ring-[var(--danger-text)]",
    ),
  };
}
