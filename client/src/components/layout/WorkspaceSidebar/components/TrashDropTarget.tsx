import { useDroppable } from "@dnd-kit/core";
import clsx from "clsx";
import { useNoteDndState } from "../noteDragContext";
import { Trash2 } from "lucide-react";
import type { ReactElement } from "react";
import { TRASH_DROP_ID, type NoteDropData } from "../model/noteDrag";

/**
 * 只在拖动笔记期间占用侧栏空间，继续使用原有的回收站落点与拖放处理。
 * @returns 可接收笔记的临时区域，未拖动时不渲染。
 */
export function TrashDropTarget(): ReactElement | null {
  const { activeNote } = useNoteDndState();
  const { isOver, setNodeRef } = useDroppable({
    id: TRASH_DROP_ID,
    data: { type: "trash" } satisfies NoteDropData,
    disabled: !activeNote,
  });

  if (!activeNote) return null;
  return (
    <div
      ref={setNodeRef}
      className={clsx(
        "mb-2 flex h-11 items-center justify-center gap-2 rounded-control border border-dashed text-[13px]",
        isOver
          ? "border-[var(--danger-text)] bg-[var(--danger-bg)] text-[var(--danger-text)]"
          : "border-border-button bg-surface text-text-muted",
      )}
    >
      <Trash2 aria-hidden="true" className="size-4" />
      移入回收站
    </div>
  );
}
