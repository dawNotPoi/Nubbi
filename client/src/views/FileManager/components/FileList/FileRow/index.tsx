import { type MouseEvent, type ReactElement, type ReactNode } from "react";
import { Ellipsis } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from "@/components/ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { FileListItem } from "@/api/file";
import FileGlyph from "@/components/file/FileGlyph";
import { formatFileSize, splitFileName } from "@/lib/file/presentation";
import type { FileManagerController } from "../../../hooks/useFileManagerController";
import { formatFileDate, formatFileFullDate, getFileTypeLabel } from "../../../model/file";
import type { ListBindings } from "../../../types";
import RenameField from "./RenameField";
import FileRowActions from "./FileRowActions";

interface RowProps {
  item: FileListItem;
  manager: Pick<FileManagerController, "search" | "select" | "selectedItems" | "editingId" | "setEditingId" |
    "run" | "rename" | "dropTargetId" | "draggingItems" | "startItemDrag" | "endItemDrag" | "dropZone">;
  hints?: ListBindings["hints"];
}

/** 将用户输入作为普通文本，避免搜索正则或脚本影响文件名。 */
function highlighted(value: string, query: string): ReactNode {
  const index = value.toLowerCase().indexOf(query.toLowerCase());
  if (!query || index === -1) return value;
  return <>{value.slice(0, index)}<mark>{value.slice(index, index + query.length)}</mark>{value.slice(index + query.length)}</>;
}

/** 文件名的单击由按钮处理，右键和拖动仍属于整行。 */
function isControl(event: MouseEvent<HTMLElement>, includeName = true): boolean {
  const target = event.target as HTMLElement;
  if (!event.currentTarget.contains(target)) return true;
  if (!includeName && target.closest("[data-name]")) return false;
  return !!target.closest("button,input,label,[role=menuitem]");
}

/**
 * 通过共享的动作处理行单击、双击和上下文菜单，保留扩展名和时间列。
 * @param props 当前行、行级操作及可选提示。
 * @returns 支持拖拽、选择和行内命名的项目。
 */
export default function FileRow({ item, manager, hints }: RowProps): ReactElement {
  const folder = item.kind === "folder";
  const [name, extension] = folder ? [item.name, ""] : splitFileName(item.name);
  const editing = manager.editingId === item._id;
  const selected = manager.selectedItems.some(entry => entry._id === item._id);
  const group = selected && manager.selectedItems.length > 1;
  const targets = group ? manager.selectedItems : [item];
  const actions = { targets, hints, run: manager.run };
  const query = manager.search.trim();
  const activeDrop = folder && manager.dropTargetId === item._id;
  const kind = getFileTypeLabel(item);

  /** 条目上单击与修饰键多选共用一次选择，避免按钮冒泡后重复切换。 */
  function select(event: MouseEvent<HTMLElement>): void {
    manager.select(item._id, { shiftKey: event.shiftKey, toggleKey: event.ctrlKey || event.metaKey });
  }

  /** 只关闭当前行，等待保存时用户可能已开始编辑下一项。 */
  function stopEditing(): void {
    manager.setEditingId((current) => current === item._id ? null : current);
  }

  return <ContextMenu disabled={editing}>
    <ContextMenuTrigger render={<li
      tabIndex={-1} data-entry={item._id} className="entryRow fileColumns" data-selected={selected} data-dropping={activeDrop}
      data-dragging={manager.draggingItems?.some(row => row._id === item._id)}
      onClick={event => {
        if (isControl(event)) return;
        event.currentTarget.focus({ preventScroll: true });
        select(event);
      }}
      onDoubleClick={event => { if (!isControl(event)) manager.run("open", [item]); }}
      onContextMenu={event => {
        if (editing || isControl(event, false)) { event.stopPropagation(); return; }
        if (!selected) manager.select(item._id);
        event.currentTarget.focus({ preventScroll: true });
      }}
      draggable={!editing}
      onDragStart={event => {
        if (isControl(event, false)) { event.preventDefault(); return; }
        if (!selected) manager.select(item._id);
        manager.startItemDrag(event, targets);
      }}
      onDragEnd={manager.endItemDrag}
      {...(folder ? manager.dropZone(item._id, item.name) : {})}>
      <label className="checkCell">
        <input aria-label={"选择 " + item.name} type="checkbox" checked={selected} onChange={() => manager.select(item._id, { toggleKey: true })} />
      </label>
      <div className="entryTitle">
        <FileGlyph item={item} />
        {editing ? <RenameField item={item} save={value => manager.rename(item, value)} close={stopEditing} /> :
          <button className="entryName" title={item.name} data-name
            onClick={event => select(event)} onDoubleClick={() => manager.run("open", [item])}>
            <span>{highlighted(name, query)}</span>{extension && <span>{highlighted(extension, query)}</span>}
          </button>}
      </div>
      <time className="entryTime" title={formatFileFullDate(item.updatedAt)}>{formatFileDate(item.updatedAt)}</time>
      <span className="entryKind" title={kind}>{kind}</span>
      <span className="entrySize">{folder ? "—" : formatFileSize(item.size)}</span>
      <div className="entryButtons">
        {!group && <Button variant="ghost" size="xs" onClick={() => manager.run("open",[item])}>{folder ? "打开" : "预览"}</Button>}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger render={<Button aria-label={item.name + " 更多操作"} variant="ghost" size="icon-xs" />}>
            <Ellipsis />
          </DropdownMenuTrigger>
          <DropdownMenuContent className="fileActions" aria-label={item.name + " 操作"}><FileRowActions {...actions} /></DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>} />
    <ContextMenuContent className="fileActions" aria-label="文件操作"><FileRowActions {...actions} context /></ContextMenuContent>
  </ContextMenu>;
}
