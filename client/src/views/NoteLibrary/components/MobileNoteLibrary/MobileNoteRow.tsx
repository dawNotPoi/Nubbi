import type { Note } from "@/api/note";
import MobileIconSlot from "@/components/layout/mobile/MobileIconSlot";
import { NoteTag } from "@/components/note/NoteTag";
import { useLongPress } from "@/hooks/useLongPress";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { formatNoteEditedTime, getNoteListStatusLabel } from "@/lib/note/library";
import { Check, ChevronRight, FileText, MoreHorizontal } from "lucide-react";
import { useState, type ReactElement } from "react";
import clsx from "clsx";
import NotePublicationMark from "../NotePublicationMark";
import { MobileNoteActionsSheet } from "./MobileNoteActionsSheet";

type MobileNoteRowProps = {
  note: Note;
  depth?: number;
  expanded?: boolean;
  canExpand?: boolean;
  pathLabel?: string;
  selecting: boolean;
  selected: boolean;
  onDelete: (note: Note) => void;
  onEnterSelection: (note: Note) => void;
  onMove: (note: Note) => void;
  onOpen: (note: Note) => void;
  onRename: (note: Note, title: string) => void;
  onReveal?: (note: Note) => void;
  onToggleExpand?: (noteId: string) => void;
  onToggleSelection: (note: Note, selected: boolean) => void;
};

/**
 * @param props 笔记、层级、选择状态与现有行操作。
 * @returns 原有独立选择模式中的笔记行及操作面板。
 */
export function MobileNoteRow({
  canExpand = false,
  depth,
  expanded = false,
  note,
  onDelete,
  onEnterSelection,
  onMove,
  onOpen,
  onRename,
  onReveal,
  onToggleExpand,
  onToggleSelection,
  pathLabel,
  selected,
  selecting,
}: MobileNoteRowProps): ReactElement {
  const [actionsOpen, setActionsOpen] = useState(false);
  // 只有目录行传入层级，根节点的层级为零，叶节点同样要预留展开槽。
  const tree = depth !== undefined;
  const indent = tree ? Math.min(depth, 5) * 12 : 0;
  const title = normalizeNoteTitle(note.title);
  const statusLabel = getNoteListStatusLabel(note.status);
  const { consumeTriggered, longPressProps } = useLongPress<HTMLButtonElement>(
    () => onEnterSelection(note),
    { disabled: selecting },
  );

  /**
   * 长按触发选择后忽略随后的点击，避免误入编辑器。
   * @returns 无返回值。
   */
  const handleMainClick = (): void => {
    if (consumeTriggered()) return;
    if (selecting) {
      onToggleSelection(note, !selected);
      return;
    }
    onOpen(note);
  };

  return (
    <>
      <li
        className={clsx(
          "row-feedback grid min-h-[68px] items-center border-b border-border-row transition-colors",
          tree && !selecting
            ? "grid-cols-[36px_minmax(0,1fr)_44px]"
            : "grid-cols-[44px_minmax(0,1fr)_44px]",
          selecting && selected && "bg-bg-selected",
        )}
        style={{ paddingInlineStart: selecting ? 0 : indent }}
      >
        <div className="relative grid h-full min-h-11 place-items-center">
          {selecting ? (
            <button
              aria-label={`${selected ? "取消选择" : "选择"}：${title}`}
              aria-pressed={selected}
              className={clsx(
                "grid size-11 place-items-center rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                selected ? "text-[var(--brand)]" : "text-text-subtle tool-feedback",
              )}
              onClick={() => onToggleSelection(note, !selected)}
              type="button"
            >
              <span
                className={clsx(
                  "grid size-[22px] place-items-center rounded-full border",
                  selected
                    ? "border-brand bg-brand text-primary-foreground"
                    : "border-border-button-hover bg-surface",
                )}
              >
                {selected ? <Check className="size-[14px]" strokeWidth={2.5} /> : null}
              </span>
            </button>
          ) : tree && canExpand ? (
            <button
              aria-label={expanded ? "收起子笔记" : "展开子笔记"}
              aria-expanded={expanded}
              className="tool-feedback absolute right-0 grid size-11 place-items-center rounded-control text-text-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              onClick={() => onToggleExpand?.(note._id)}
              type="button"
            >
              <ChevronRight
                aria-hidden="true"
                className={clsx("size-[18px] motion-safe:transition-transform", expanded && "rotate-90")}
              />
            </button>
          ) : !tree ? (
            <MobileIconSlot>
              <FileText strokeWidth={1.9} />
            </MobileIconSlot>
          ) : null}
        </div>

        <button
          {...longPressProps}
          id={`note-title-${note._id}`}
          aria-pressed={selecting ? selected : undefined}
          className="flex min-h-11 min-w-0 select-none items-center gap-2 py-2.5 pr-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"
          onClick={handleMainClick}
          style={{ paddingInlineStart: selecting ? indent : 0 }}
          type="button"
        >
          {tree && <FileText aria-hidden="true" className="size-4 shrink-0 text-text-muted" />}
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-2 text-[15px] font-medium leading-5 text-text-primary">
              <span className="truncate">{title}</span>
              <NotePublicationMark note={note} mobile />
            </span>
            <span className="mt-1 flex min-w-0 items-center gap-1.5 overflow-hidden text-[12px] leading-4 text-text-muted">
              <span className="shrink-0">{formatNoteEditedTime(note)}</span>
              {statusLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={clsx(
                      "shrink-0 rounded-compact px-1.5 py-0.5 text-[11px] font-medium",
                      note.status === "inbox"
                        ? "bg-[var(--status-inbox-bg)] text-[var(--status-inbox-text)]"
                        : "bg-[var(--status-archived-bg)] text-[var(--status-archived-text)]",
                    )}
                  >
                    {statusLabel}
                  </span>
                </>
              )}
              {pathLabel ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{pathLabel}</span>
                </>
              ) : note.tags[0] ? (
                <NoteTag name={note.tags[0]} />
              ) : null}
            </span>
          </span>
        </button>

        <div className="grid h-full min-h-11 place-items-center">
          {!selecting ? (
            <button
              aria-label={`更多操作：${title}`}
              className="grid size-11 place-items-center rounded-control text-text-subtle transition-colors tool-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              onClick={() => setActionsOpen(true)}
              type="button"
            >
              <MoreHorizontal className="size-[19px]" />
            </button>
          ) : null}
        </div>
      </li>

      <MobileNoteActionsSheet
        note={note}
        open={actionsOpen}
        onDelete={onDelete}
        onMove={onMove}
        onOpenChange={setActionsOpen}
        onRename={onRename}
        onReveal={onReveal}
        onSelect={onEnterSelection}
      />
    </>
  );
}
