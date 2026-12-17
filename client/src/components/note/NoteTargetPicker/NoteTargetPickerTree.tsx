import type { Note, SearchNote } from "@/api/note";
import type { ReactElement, ReactNode } from "react";
import { NoteTargetPickerRow } from "./NoteTargetPickerRow";

type NoteTarget = Note | SearchNote;

type NoteTargetPickerTreeProps = {
  childrenByParentId: Map<string, Note[]>;
  disabled?: boolean;
  expandedIds: Set<string>;
  notes: NoteTarget[];
  selectedId?: string | null;
  onSelect: (note: Note) => void;
  onToggle: (noteId: string) => void;
};

/**
 * 按展开状态递归显示笔记，并限制不可选的目标。
 * @param props 层级索引、展开状态和选择回调。
 * @returns 当前层级及展开的子树。
 */
export function NoteTargetPickerTree({
  childrenByParentId,
  disabled = false,
  expandedIds,
  notes,
  onSelect,
  onToggle,
  selectedId,
}: NoteTargetPickerTreeProps): ReactElement {
  /**
   * 只递归展开可见子树，沿当前路径记录祖先以避免循环引用。
   * @param note 当前候选笔记。
   * @param depth 当前缩进层数。
   * @param parentIds 已经过的祖先标识。
   * @returns 当前笔记行和可见子项。
   */
  const renderRows = (note: NoteTarget, depth: number, parentIds: Set<string>): ReactNode => {
    const childNotes = childrenByParentId.get(note._id) ?? [];
    const expanded = expandedIds.has(note._id);
    const nextParentIds = new Set(parentIds).add(note._id);

    return (
      <div key={`${note._id}-${depth}`}>
        <NoteTargetPickerRow
          active={selectedId === note._id}
          depth={depth}
          disabled={disabled}
          expanded={expanded}
          hasChildren={childNotes.length > 0}
          note={note}
          onSelect={onSelect}
          onToggle={onToggle}
        />
        {expanded
          ? childNotes
              .filter((child) => !nextParentIds.has(child._id))
              .map((child) => renderRows(child, depth + 1, nextParentIds))
          : null}
      </div>
    );
  };

  return (
    <div className="space-y-1">{notes.map((note) => renderRows(note, 0, new Set<string>()))}</div>
  );
}
