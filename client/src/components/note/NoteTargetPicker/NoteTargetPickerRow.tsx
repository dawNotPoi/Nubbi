import type { Note, SearchNote } from "@/api/note";
import clsx from "clsx";
import type { ReactElement } from "react";
import { ChevronRight, FileText } from "lucide-react";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";

type NoteTargetPickerRowProps = {
  active?: boolean;
  disabled?: boolean;
  depth?: number;
  expanded?: boolean;
  hasChildren?: boolean;
  note: Note | SearchNote;
  onSelect: (note: Note) => void;
  onToggle?: (noteId: string) => void;
};

/**
 * @param props 当前可选目标、层级、展开标记与移动回调。
 * @returns 目标选择器中的笔记行。
 */
export function NoteTargetPickerRow({
  active = false,
  disabled = false,
  depth = 0,
  expanded = false,
  hasChildren,
  note,
  onSelect,
  onToggle,
}: NoteTargetPickerRowProps): ReactElement {
  const pathLabel = "pathLabel" in note ? note.pathLabel : "";
  const canExpand = hasChildren ?? note.hasChildren;

  return (
    <div
      aria-disabled={disabled || undefined}
      className={clsx(
        "group flex min-h-9 w-full items-center gap-1 rounded-control pr-2 text-left transition-colors",
        "row-feedback focus-within:bg-control-focus",
        active && "bg-control-focus",
        disabled && "cursor-wait opacity-70",
      )}
      style={{ paddingLeft: `min(${8 + depth * 16}px, 40%)` }}
    >
      {canExpand ? (
        <button
          aria-expanded={expanded}
          aria-label={
            (expanded ? "收起" : "展开") + "「" + normalizeNoteTitle(note.title) + "」的子笔记"
          }
          className="flex size-5 shrink-0 items-center max-md:size-11 justify-center rounded-compact text-text-subtle tool-feedback hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          disabled={disabled}
          onClick={(event) => {
            event.stopPropagation();
            onToggle?.(note._id);
          }}
          type="button"
        >
          <ChevronRight
            className={clsx("size-3.5 transition-transform", expanded && "rotate-90")}
          />
        </button>
      ) : (
        <span className="size-5 shrink-0 max-md:size-11" />
      )}
      <button
        className="flex min-w-0 flex-1 items-center gap-2 rounded-compact py-1 max-md:min-h-11 max-md:min-w-11 text-left outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        disabled={disabled}
        onClick={() => onSelect(note)}
        type="button"
      >
        <FileText className="size-4 shrink-0 text-text-subtle" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] leading-5">
            {normalizeNoteTitle(note.title)}
          </span>
          {pathLabel ? (
            <span className="block truncate text-xs leading-4 text-text-subtle">{pathLabel}</span>
          ) : null}
        </span>
      </button>
    </div>
  );
}
