import { useDroppable } from "@dnd-kit/core";
import clsx from "clsx";
import { useNoteDndState } from "../../noteDragContext";
import type { PropsWithChildren, ReactElement } from "react";
import { ROOT_HEADER_DROP_ID, ROOT_FOOTER_DROP_ID, type NoteDropData } from "../../model/noteDrag";

/**
 * @param props 侧栏中的笔记分组标题。
 * @returns 可接收子笔记的根级拖放区域。
 */
export function RootHeaderDropZone({ children }: PropsWithChildren): ReactElement {
  const { activeNote } = useNoteDndState();
  const { isOver, setNodeRef } = useDroppable({
    id: ROOT_HEADER_DROP_ID,
    data: { type: "root" } satisfies NoteDropData,
    disabled: !activeNote,
  });
  const canDropToRoot = Boolean(activeNote && activeNote.parentId != null);

  return (
    <div
      className={clsx(
        "rounded-compact",
        isOver && canDropToRoot && "nubbi-note-root-target bg-brand-soft ring-1 ring-inset ring-[var(--focus-border)]",
      )}
      ref={setNodeRef}
    >
      {children}
    </div>
  );
}

/**
 * @returns 拖动子笔记时显示的根级落点，其他时间不占位。
 */
export function RootDropIndicator(): ReactElement | null {
  const { activeNote } = useNoteDndState();
  const { isOver, setNodeRef } = useDroppable({
    id: ROOT_FOOTER_DROP_ID,
    data: { type: "root" } satisfies NoteDropData,
    disabled: !activeNote,
  });

  if (!activeNote || activeNote.parentId == null) return null;

  return (
    <div
      className={clsx(
        "mt-1 rounded-compact border border-dashed border-border-button px-2 py-1.5 text-center text-xs text-text-subtle",
        isOver && "border-[var(--brand)] bg-brand-soft text-[var(--brand)]",
      )}
      ref={setNodeRef}
    >
      拖到此处移至根级
    </div>
  );
}
