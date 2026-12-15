import { NoteTag } from "@/components/note/NoteTag";
import { useDraftValue } from "@/hooks/useDraftValue";
import type { Note } from "@/api/note";
import {
  formatNoteEditedTime,
  type NoteLibraryRow as NoteLibraryRowModel,
  type NoteLibraryViewMode,
} from "@/lib/note/library";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import clsx from "clsx";
import {
  ChevronRight,
  FileText,
  FolderInput,
  LocateFixed,
  MoreHorizontal,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactElement } from "react";
import { STATUS_LABELS } from "../model/filterOptions";

type NoteLibraryRowProps = {
  row: NoteLibraryRowModel;
  selected: boolean;
  viewMode: NoteLibraryViewMode;
  onDelete: (note: Note) => void;
  onMove: (notes: Note[]) => void;
  onOpen: (note: Note) => void;
  onRename: (note: Note, title: string) => void;
  onRevealInTree: (noteId: string) => void;
  onToggle: (checked: boolean, noteId: string) => void;
  onToggleExpand: (noteId: string) => void;
};

/**
 * 桌面记录提供行选择、原位重命名和独立的打开入口。
 * @param props 行模型、选中状态及原业务回调。
 * @returns 带统一基础控件的笔记行。
 */
export function NoteLibraryRow({
  onDelete,
  onMove,
  onOpen,
  onRename,
  onRevealInTree,
  onToggle,
  onToggleExpand,
  row,
  selected,
  viewMode,
}: NoteLibraryRowProps): ReactElement {
  const { note } = row;
  const noteTitle = normalizeNoteTitle(note.title);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useDraftValue(noteTitle);
  const inputRef = useRef<HTMLInputElement>(null);
  const skipBlurCommitRef = useRef(false);
  const canExpand = viewMode === "tree" && row.hasChildren;

  useEffect(() => {
    if (!editing) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [editing]);

  /**
   * 进入原位重命名，阻止点击同时触发整行选择。
   * @param event 标题按钮的点击事件。
   * @returns 无返回值。
   */
  const startRename = (event: MouseEvent): void => {
    event.stopPropagation();
    skipBlurCommitRef.current = false;
    setEditing(true);
  };

  /**
   * 提交实际变化的名称，并阻止 Enter 后的 blur 再次提交。
   * @returns 无返回值。
   */
  const finishRename = (): void => {
    skipBlurCommitRef.current = true;
    const nextTitle = normalizeNoteTitle(draftTitle);
    setDraftTitle(nextTitle);
    setEditing(false);

    if (nextTitle !== noteTitle) {
      onRename(note, nextTitle);
    }
  };

  /**
   * 放弃临时名称，后续 blur 不再提交。
   * @returns 无返回值。
   */
  const cancelRename = (): void => {
    skipBlurCommitRef.current = true;
    setDraftTitle(noteTitle);
    setEditing(false);
  };

  return (
    <li
      className={clsx(
        "note-library__grid note-library__row cursor-pointer row-feedback focus-within:bg-control-focus",
        selected && "bg-bg-selected",
      )}
      data-selected={selected || undefined}
      style={{
        "--note-indent": viewMode === "tree" ? `min(${row.depth * 14}px, 22%)` : "0px",
      } as CSSProperties}
      onClick={() => onToggle(!selected, note._id)}
    >
      <div
        className="note-library__select flex h-full items-center justify-center"
        onClick={(event) => {
          event.stopPropagation();
          onToggle(!selected, note._id);
        }}
      >
        <Checkbox
          aria-label={`选择笔记：${noteTitle}`}
          checked={selected}
          onClick={(event) => event.stopPropagation()}
          onCheckedChange={(checked) => onToggle(checked, note._id)}
        />
      </div>
      <div className="note-library__name flex min-w-0 items-center">
        <div
          className="flex min-w-0 flex-1 items-center gap-1.5"
          style={{ paddingLeft: "var(--note-indent)" }}
        >
          {viewMode === "tree" ? (
            <button
              aria-expanded={canExpand ? row.expanded : undefined}
              aria-label={row.expanded ? "收起子笔记" : "展开子笔记"}
              className={clsx(
                "flex size-9 shrink-0 items-center justify-center rounded-control text-text-subtle nubbi-pressable transition-colors tool-feedback hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring md:size-5 md:rounded-compact",
                !canExpand && "invisible",
              )}
              onClick={(event) => {
                event.stopPropagation();
                if (canExpand) onToggleExpand(note._id);
              }}
              title={row.expanded ? "收起" : "展开"}
              type="button"
            >
              <ChevronRight
                className={clsx(
                  "size-[18px] transition-transform md:size-4",
                  row.expanded && "rotate-90",
                )}
                strokeWidth={2.2}
              />
            </button>
          ) : null}
          <FileText aria-hidden="true" className="note-library__doc-icon size-[18px] shrink-0" strokeWidth={1.9} />
          <div className="flex min-w-0 flex-1 flex-col justify-center">
            {editing ? (
              <Input
                ref={inputRef}
                aria-label="重命名笔记"
                className="h-10 min-w-0 rounded-control border border-border-button bg-surface px-2 pl-2 font-medium outline-none shadow-focus-input md:h-8"
                onBlur={() => {
                  if (skipBlurCommitRef.current) {
                    skipBlurCommitRef.current = false;
                    return;
                  }
                  finishRename();
                }}
                onChange={(event) => setDraftTitle(event.target.value)}
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return;
                  if (event.key === "Enter") {
                    event.preventDefault();
                    finishRename();
                  }
                  if (event.key === "Escape") {
                    event.preventDefault();
                    cancelRename();
                  }
                }}
                value={draftTitle}
              />
            ) : (
              <button
                className="max-w-full self-start truncate rounded-compact px-1 py-1 text-left font-medium tool-feedback focus-visible:outline-2 focus-visible:outline-focus-ring"
                onClick={startRename}
                title={`重命名：${noteTitle}`}
                type="button"
              >
                {noteTitle}
              </button>
            )}
            {viewMode === "search" && row.pathLabel ? (
              <span className="truncate px-1 text-xs text-text-subtle">
                {row.pathLabel}
              </span>
            ) : null}
          </div>
        </div>
      </div>
      <div className="note-library__metadata">
        <span className="note-library__time truncate text-xs tabular-nums text-text-muted">
          {formatNoteEditedTime(note)}
        </span>
        <div className="note-library__status flex min-w-0 flex-wrap items-center gap-1">
          <span className="note-library__state" data-status={note.status}>
            {STATUS_LABELS[note.status] ?? note.status}
          </span>
          {note.published ? (
            <span className="rounded-compact bg-[var(--status-published-bg)] px-1.5 py-0.5 text-xs font-medium text-[var(--status-published-text)]">
              已发布
            </span>
          ) : null}
          {note.tags.slice(0, 2).map((tag) => (
            <NoteTag key={tag} name={tag} className="max-w-[86px]" />
          ))}
        </div>
      </div>
      <div className="note-library__actions flex items-center justify-end gap-0.5 text-text-muted">
        {viewMode === "search" ? (
          <button
            aria-label="在树中定位"
            className="flex size-10 items-center justify-center rounded-control text-text-subtle nubbi-pressable transition-colors tool-feedback hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring md:size-7 md:rounded-compact"
            onClick={(event) => {
              event.stopPropagation();
              onRevealInTree(note._id);
            }}
            title="在树中定位"
            type="button"
          >
            <LocateFixed className="size-[18px] md:size-4" />
          </button>
        ) : null}
        <Button
          variant="ghost"
          size="xs"
          className="px-2 text-text-muted"
          onClick={(event) => {
            event.stopPropagation();
            onOpen(note);
          }}
          type="button"
        >
          打开
        </Button>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-xs"
                className="size-10 rounded-control md:size-7 md:rounded-compact"
                aria-label={`更多操作：${noteTitle}`}
                onClick={(event) => event.stopPropagation()}
                title="更多"
              >
                <MoreHorizontal aria-hidden="true" className="size-[18px] md:size-4" />
              </Button>
            }
          />
          <DropdownMenuContent aria-label="笔记操作">
            <DropdownMenuItem onClick={() => onMove([note])}>
              <FolderInput aria-hidden="true" className="size-4" />
              移动
            </DropdownMenuItem>
            <DropdownMenuItem destructive onClick={() => onDelete(note)}>
              <Trash2 aria-hidden="true" className="size-4" />
              删除
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
}
