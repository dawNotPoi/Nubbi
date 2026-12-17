import { NoteTag } from "@/components/note/NoteTag";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { formatNoteEditedTime, type NoteLibraryRow as LibraryRow } from "@/lib/note/library";
import { ChevronRight, Files, FileText, Globe2 } from "lucide-react";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { STATUS_LABELS } from "../../../model/filterOptions";
import { NoteSelectionIcon } from "../../NoteSelectionIcon";
import { NoteRowActions } from "./NoteRowActions";
import { RenameInput } from "./RenameInput";

/** 层级过深时限制视觉缩进，预留标题空间，实际父子关系保持不变。 */
const MAX_INDENT_DEPTH = 5;
const VISIBLE_TAG_LIMIT = 2;

type RowProps = {
  row: LibraryRow;
  selected: boolean;
  partial: boolean;
  onToggle: (checked: boolean) => void;
  onExpand: () => void;
  onOpen: () => void;
  onRename: (title: string) => void;
  onMove: () => void;
  onRecycle: () => void;
  onLocate?: () => void;
};

/**
 * 名称进入编辑器，箭头管理层级，图标和空白处切换选择。
 * @param props 目录记录、层级标记、选择状态与定位回调。
 * @returns 轻目录的一条笔记及原位操作。
 */
export default function NoteLibraryRow({
  row,
  selected,
  partial,
  onToggle,
  onExpand,
  onOpen,
  onRename,
  onMove,
  onRecycle,
  onLocate,
}: RowProps): ReactElement {
  const { note, depth, expanded } = row;
  const id = note._id;
  const title = normalizeNoteTitle(note.title);
  const expandable = row.hasChildren && !row.matched;
  const [editing, setEditing] = useState(false);
  const titleRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const updated = note.updatedAt || note.createdAt;
  const DocumentIcon = expandable ? Files : FileText;

  useLayoutEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false;
      titleRef.current?.focus({ preventScroll: true });
    }
  }, [editing]);

  /** 键盘提交后回到标题，鼠标移出时尊重用户刚点击的目标。 */
  const finishRename = (value: string | null, keyboard: boolean): void => {
    restoreFocus.current = keyboard;
    setEditing(false);
    if (value && value !== title) onRename(value);
  };

  return (
    <li
      className="note-library__row note-selectable"
      data-selected={selected || undefined}
      data-nested={depth > 0 || undefined}
      data-last={row.lastSibling || undefined}
      data-branch={(expandable && depth > 0) || undefined}
      style={{ "--note-depth": Math.min(depth, MAX_INDENT_DEPTH) } as CSSProperties}
      onClick={(event) => {
        if (editing || !(event.target instanceof Element)) return;
        if (event.target.closest('button, input, [role="checkbox"], [role="menu"]')) return;
        onToggle(!selected);
      }}
    >
      <div className="note-library__name">
        {row.continuingDepths?.map(
          (level) =>
            level < MAX_INDENT_DEPTH && (
              <span
                key={level}
                className="note-library__guide"
                aria-hidden="true"
                style={{ "--note-depth": level } as CSSProperties}
              />
            ),
        )}
        {depth > 0 && <span className="note-library__branch" aria-hidden="true" />}
        <span className="note-library__fold">
          {expandable && (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-expanded={expanded}
              aria-label={`${expanded ? "收起" : "展开"}「${title}」`}
              onClick={onExpand}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          )}
        </span>
        <NoteSelectionIcon
          checked={selected}
          partial={partial}
          label={`选择笔记「${title}」`}
          icon={<DocumentIcon aria-hidden="true" />}
          onToggle={onToggle}
        />
        <div className="note-library__label">
          {editing ? (
            <RenameInput title={title} onFinish={finishRename} />
          ) : (
            <button
              ref={titleRef}
              type="button"
              id={`note-title-${id}`}
              className="note-library__title"
              title={title}
              aria-keyshortcuts="F2"
              onClick={onOpen}
              onKeyDown={(event) => {
                if (event.key !== "F2" || event.nativeEvent.isComposing) return;
                event.preventDefault();
                setEditing(true);
              }}
            >
              {title}
            </button>
          )}
          {row.pathLabel && (
            <span className="note-library__path" title={row.pathLabel}>
              {row.pathLabel}
            </span>
          )}
        </div>
        {expandable && !expanded && !editing && (
          <span className="note-library__children" title={`${row.childCount} 篇子笔记`}>
            {row.childCount} 篇
          </span>
        )}
        {note.published && (
          <Tooltip content="已发布">
            <Globe2 className="note-library__published" aria-label="已发布" role="img" />
          </Tooltip>
        )}
        {!editing && <NoteRowTags tags={note.tags} />}
      </div>
      <div className="note-library__metadata">
        <span className="note-library__state" data-status={note.status}>
          {STATUS_LABELS[note.status]}
        </span>
        <time
          className="note-library__time"
          dateTime={updated}
          title={updated ? new Date(updated).toLocaleString("zh-CN") : undefined}
        >
          {formatNoteEditedTime(note)}
        </time>
      </div>
      <NoteRowActions
        title={title}
        editing={editing}
        onLocate={onLocate}
        onRename={() => setEditing(true)}
        onMove={onMove}
        onRecycle={onRecycle}
      />
    </li>
  );
}

/** 同一组标签在宽行显示前两项，在窄行只保留总数。 */
function NoteRowTags({ tags }: { tags: string[] }): ReactElement | null {
  if (!tags.length) return null;
  const hiddenTags = tags.slice(VISIBLE_TAG_LIMIT);
  const hiddenLabel = hiddenTags.join("、");

  return (
    <div className="note-library__tags">
      <span className="note-library__tag-total" title={tags.join("、")}>
        +{tags.length}
      </span>
      {tags.slice(0, VISIBLE_TAG_LIMIT).map((tag) => (
        <NoteTag name={tag} key={tag} />
      ))}
      {hiddenTags.length > 0 && (
        <Tooltip content={hiddenLabel}>
          <span aria-label={hiddenLabel}>+{hiddenTags.length}</span>
        </Tooltip>
      )}
    </div>
  );
}
