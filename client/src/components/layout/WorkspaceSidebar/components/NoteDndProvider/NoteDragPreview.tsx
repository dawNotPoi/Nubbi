import type { Note } from "@/api/note";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { FileText } from "lucide-react";
import type { ReactElement } from "react";

/**
 * @param props 拖动中的笔记。
 * @returns 跟随指针的标题预览。
 */
export function NoteDragPreview({ note }: { note: Note }): ReactElement {
  return (
    <div className="nubbi-note-drag-preview flex max-w-56 items-center gap-1.5 rounded-control border border-border-row bg-surface px-2 py-1 text-sm leading-[var(--line-height-list)] text-text-primary shadow-popover">
      <FileText className="size-[var(--icon-size-list)] shrink-0 text-text-subtle" />
      <span className="nubbi-sidebar-label">{normalizeNoteTitle(note.title)}</span>
    </div>
  );
}
