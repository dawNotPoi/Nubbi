import MobileHeaderActionButton from "@/components/layout/mobile/MobileHeaderActionButton";
import { useLongPress } from "@/hooks/useLongPress";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { STATUS_LABELS } from "@/lib/note/library";
import { cn } from "@/lib/utils";
import { Bot, Check, CornerDownRight, FileText, MoreHorizontal } from "lucide-react";
import type { ReactElement } from "react";
import { formatTrashDate, type TrashNoteRow } from "../../model/trash";

interface MobileTrashRowProps {
  row: TrashNoteRow;
  busy: boolean;
  showPath: boolean;
  selecting: boolean;
  selected: boolean;
  onActions: () => void;
  onSelect: () => void;
  onToggle: () => void;
}

/**
 * 浏览时点按行与更多按钮打开同一个菜单，选择时整行只负责勾选。
 * @param props 回收站可见行、父级提示、选择状态和行级操作。
 * @returns 包含来源、删除时间和层级信息的触控行。
 */
export default function MobileTrashRow({
  row,
  busy,
  showPath,
  selecting,
  selected,
  onActions,
  onSelect,
  onToggle,
}: MobileTrashRowProps): ReactElement {
  const { note, parentInTrash, depth, pathLabel } = row;
  const title = normalizeNoteTitle(note.title);
  const Icon = parentInTrash ? CornerDownRight : note.source === "agent" ? Bot : FileText;
  const { consumeTriggered, longPressProps } = useLongPress<HTMLButtonElement>(onSelect, {
    disabled: busy || selecting,
  });

  /**
   * 长按已进入多选时不再执行抬手产生的点按。
   * @returns 无返回值。
   */
  function activate(): void {
    if (consumeTriggered()) return;
    if (selecting) onToggle();
    else onActions();
  }

  return (
    <li
      className={cn(
        "flex items-center gap-1 border-b border-border-row",
        selecting && selected && "bg-bg-selected",
      )}
    >
      <button
        {...longPressProps}
        type="button"
        aria-pressed={selecting ? selected : undefined}
        aria-haspopup={selecting ? undefined : "dialog"}
        className="row-feedback flex min-h-[68px] min-w-0 flex-1 select-none items-center py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"
        disabled={busy}
        onClick={activate}
      >
        <span className="grid size-11 shrink-0 place-items-center" aria-hidden="true">
          {selecting ? (
            <span
              className={cn(
                "grid size-[22px] place-items-center rounded-full border",
                selected
                  ? "border-brand bg-brand text-primary-foreground"
                  : "border-border-button-hover bg-surface",
              )}
            >
              {selected && <Check className="size-3.5" strokeWidth={2.5} />}
            </span>
          ) : (
            <Icon className="size-5 text-text-muted" />
          )}
        </span>
        <span
          className="min-w-0 flex-1"
          style={{ paddingInlineStart: showPath ? 0 : Math.min(depth, 4) * 10 }}
        >
          <span className="block truncate text-[15px] font-medium leading-5">{title}</span>
          <span className="mt-1 block truncate text-xs text-text-muted">
            {note.source === "agent" ? "Agent" : "我的笔记"} · {STATUS_LABELS[note.status]} ·{" "}
            {formatTrashDate(note.deletedAt)}
          </span>
          {parentInTrash && (
            <span className="mt-1 block truncate text-xs text-text-muted">
              随父笔记恢复{showPath && pathLabel ? ` · ${pathLabel}` : ""}
            </span>
          )}
        </span>
      </button>
      {!selecting && (
        <MobileHeaderActionButton
          label={`更多操作：${title}`}
          icon={MoreHorizontal}
          aria-haspopup="dialog"
          disabled={busy}
          onClick={onActions}
        />
      )}
    </li>
  );
}
