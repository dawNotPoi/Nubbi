import type { Note } from "@/api/note";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { STATUS_LABELS } from "@/lib/note/library";
import { Check, CircleDot, Ellipsis, ImagePlus, Library, Tag, Trash2 } from "lucide-react";
import { useRef, type ReactElement } from "react";

interface Props {
  note: Note;
  disabled: boolean;
  onStatus: (status: Note["status"]) => void;
  onManageTags: () => void;
  onEditSeries: () => void;
  onEditCover: () => void;
  onRecycle: () => void;
}

/**
 * @param props 已确认属性、编辑入口与统一回收确认动作。
 * @returns 桌面顶栏的文档操作菜单。
 */
export default function NoteMoreMenu({
  note,
  disabled,
  onStatus,
  onManageTags,
  onEditSeries,
  onEditCover,
  onRecycle,
}: Props): ReactElement {
  const next = useRef<(() => void) | null>(null);
  return (
    <DropdownMenu
      onOpenChangeComplete={(open) => {
        if (open) return;
        const action = next.current;
        next.current = null;
        action?.();
      }}
    >
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon" aria-label="笔记更多操作" title="笔记更多操作">
            <Ellipsis />
          </Button>
        }
      />
      <DropdownMenuContent className="w-48">
        <DropdownMenuSub>
          <DropdownMenuSubTrigger disabled={disabled}>
            <CircleDot />
            笔记状态
            <span className="text-xs text-text-subtle">{STATUS_LABELS[note.status]}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuContent side="left" align="start">
            {(["inbox", "active", "archived"] as const).map((status) => (
              <DropdownMenuItem
                key={status}
                disabled={disabled}
                onClick={() => {
                  if (note.status !== status) onStatus(status);
                }}
              >
                {STATUS_LABELS[status]}
                {note.status === status && <Check className="ml-auto" aria-label="当前状态" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenuSub>
        <DropdownMenuItem
          disabled={disabled}
          onClick={() => {
            next.current = onManageTags;
          }}
        >
          <Tag />
          管理标签
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={disabled}
          onClick={() => {
            next.current = onEditSeries;
          }}
        >
          <Library />
          文章系列
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={disabled}
          onClick={() => {
            next.current = onEditCover;
          }}
        >
          <ImagePlus />
          {note.cover ? "编辑封面" : "添加封面"}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={disabled}
          destructive
          onClick={() => {
            next.current = onRecycle;
          }}
        >
          <Trash2 />
          移入回收站
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
