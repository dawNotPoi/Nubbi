import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { getNoteListStatusLabel } from "@/lib/note/library";
import { CornerDownRight, FileText } from "lucide-react";
import type { CSSProperties, ReactElement } from "react";
import { NoteSelectionIcon } from "../../NoteSelectionIcon";
import {
  formatDeletedTime,
  formatTrashDate,
  formatTrashSource,
  type TrashNoteRow,
} from "../model/trash";
import { TrashActions } from "./TrashActions";

interface RowProps {
  row: TrashNoteRow;
  filtered: boolean;
  busy: boolean;
  selected: boolean;
  partial: boolean;
  onToggle: (checked: boolean) => void;
  onRestore: () => void;
  onPurge: () => void;
}

/**
 * 首行对齐图标、标题与操作，第二行单独解释恢复位置或删除时间和来源。
 * @param props 删除记录、选择与操作状态、当前是否筛选。
 * @returns 一条回收站记录。
 */
export function TrashPanelRow({
  row,
  filtered,
  busy,
  selected,
  partial,
  onToggle,
  onRestore,
  onPurge,
}: RowProps): ReactElement {
  const { note, parentInTrash, depth } = row;
  const title = normalizeNoteTitle(note.title);
  const Icon = parentInTrash ? CornerDownRight : FileText;
  const info = getTrashRowInfo(row, filtered);

  return (
    <li
      className="note-trash__row note-selectable"
      data-selected={selected || undefined}
      style={{ "--trash-depth": Math.min(depth, 4) } as CSSProperties}
      onClick={(event) => {
        if (busy || !(event.target instanceof Element)) return;
        if (event.target.closest('button, input, [role="checkbox"]')) return;
        onToggle(!selected);
      }}
    >
      <NoteSelectionIcon
        icon={<Icon aria-hidden="true" />}
        label={`选择已删除笔记「${title}」`}
        checked={selected}
        partial={partial}
        disabled={busy}
        onToggle={onToggle}
      />
      <strong title={title}>{title}</strong>
      <span
        className="note-trash__info"
        title={parentInTrash ? info : formatDeletedTime(note.deletedAt)}
      >
        {info}
      </span>
      <TrashActions
        busy={busy}
        label={`「${title}」`}
        onRestore={parentInTrash ? undefined : onRestore}
        onPurge={onPurge}
      />
    </li>
  );
}

/**
 * 子笔记优先说明恢复约束，独立笔记提示删除时间和来源。
 * @param row 删除前的父子关系和回收站记录。
 * @param filtered 是否需要补充被筛选隐藏的祖先路径。
 * @returns 标题下方的辅助信息。
 */
function getTrashRowInfo(row: TrashNoteRow, filtered: boolean): string {
  if (row.parentInTrash) {
    const hint = filtered && row.pathLabel ? `随「${row.pathLabel}」恢复` : "随父笔记一并恢复";
    const statusLabel = getNoteListStatusLabel(row.note.status);
    return statusLabel ? `${hint} · ${statusLabel}` : hint;
  }
  return `${formatTrashDate(row.note.deletedAt)} · ${formatTrashSource(row.note)}`;
}
