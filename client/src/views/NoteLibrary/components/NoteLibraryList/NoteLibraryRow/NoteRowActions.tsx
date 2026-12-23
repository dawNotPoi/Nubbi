import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip } from "@/components/ui/tooltip";
import { Ellipsis, FolderInput, LocateFixed, Pencil, Trash2 } from "lucide-react";
import type { ReactElement } from "react";

interface NoteRowActionsProps {
  title: string;
  editing: boolean;
  onLocate?: () => void;
  onRename: () => void;
  onMove: () => void;
  onRecycle: () => void;
}

/**
 * 搜索结果可直接回到目录，开始重命名时把焦点留给输入框。
 * @param props 当前标题、编辑状态和行操作。
 * @returns 可选的定位入口及单行操作菜单。
 */
export function NoteRowActions({
  title,
  editing,
  onLocate,
  onRename,
  onMove,
  onRecycle,
}: NoteRowActionsProps): ReactElement {
  return (
    <div className="note-library__actions">
      {onLocate && (
        <Tooltip content="在目录中定位">
          <Button
            variant="ghost"
            size="icon-compact"
            aria-label={`在目录中定位「${title}」`}
            onClick={onLocate}
          >
            <LocateFixed aria-hidden="true" />
          </Button>
        </Tooltip>
      )}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-compact" aria-label={`更多操作「${title}」`} />
          }
        >
          <Ellipsis aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          aria-label="笔记操作"
          className="min-w-40"
          finalFocus={editing ? false : undefined}
        >
          <DropdownMenuItem onClick={onRename}>
            <Pencil aria-hidden="true" />
            重命名<kbd className="ml-auto font-sans text-xs text-text-subtle">F2</kbd>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onMove}>
            <FolderInput aria-hidden="true" />
            移动
          </DropdownMenuItem>
          <hr className="mx-0.5 my-1 border-border-row" />
          <DropdownMenuItem destructive onClick={onRecycle}>
            <Trash2 aria-hidden="true" />
            移入回收站
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
