import type { Note, UpdateNotePropertiesInput } from "@/api/note";
import MobileHeaderActionButton from "@/components/layout/mobile/MobileHeaderActionButton";
import { DEFAULT_NOTE_COVER } from "@/components/note/noteDefaults";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetRow,
  SheetSeparator,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ImageMinus, ImagePlus, Library, MoreHorizontal, Tag, Trash2 } from "lucide-react";
import { useRef, useState, type ReactElement } from "react";
import type { NotePublication } from "../../hooks/useNotePublication";
import NotePublishControl from "../NotePublishControl";
import MobileNoteStatus from "./MobileNoteStatus";

interface MobileNoteDetailSheetProps {
  note: Pick<Note, "cover" | "status" | "tags">;
  publication: NotePublication;
  title: string;
  saving: boolean;
  onUpdate: (properties: Pick<UpdateNotePropertiesInput, "cover" | "status">) => void;
  onEditCover: () => void;
  onManageTags: () => void;
  onEditSeries: () => void;
  onRecycle: () => void;
}

/**
 * 在同一篇笔记内管理属性，先完成当前面板的焦点归还，再打开封面、标签或回收确认。
 * @param props 当前笔记属性、保存状态及已有的属性编辑与回收入口。
 * @returns 手机顶栏更多按钮和笔记属性抽屉。
 */
export default function MobileNoteDetailSheet({
  note,
  publication,
  title,
  saving,
  onUpdate,
  onEditCover,
  onManageTags,
  onEditSeries,
  onRecycle,
}: MobileNoteDetailSheetProps): ReactElement {
  const [open, setOpen] = useState(false);
  const afterClose = useRef<(() => void) | null>(null);

  /**
   * @param action 关闭动画结束后需要打开的面板或确认框。
   * @returns 无返回值。
   */
  function openAfterClose(action: () => void): void {
    afterClose.current = action;
    setOpen(false);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(visible) => {
        const next = afterClose.current;
        afterClose.current = null;
        if (!visible) next?.();
      }}
    >
      <SheetTrigger
        render={<MobileHeaderActionButton label="笔记更多操作" icon={MoreHorizontal} />}
      />
      <SheetContent
        showClose
        header={
          <SheetHeader className="mb-0 pr-0">
            <SheetTitle className="truncate">{title}</SheetTitle>
            <SheetDescription aria-live="polite">
              {saving ? "正在保存…" : "笔记属性"}
            </SheetDescription>
          </SheetHeader>
        }
      >
        <div aria-busy={saving}>
          <NotePublishControl publication={publication} mobile />
          <MobileNoteStatus
            value={note.status}
            disabled={saving}
            onChange={(status) => onUpdate({ status })}
          />
          <SheetSeparator />
          {note.cover ? (
            <>
              <SheetRow disabled={saving} onClick={() => openAfterClose(onEditCover)}>
                <ImagePlus aria-hidden="true" />
                <span className="flex-1">更换封面</span>
                <img
                  className="h-8 w-16 rounded-compact object-cover"
                  src={note.cover}
                  alt="当前封面"
                />
              </SheetRow>
              <SheetRow
                disabled={saving}
                onClick={() => {
                  onUpdate({ cover: "" });
                  setOpen(false);
                }}
              >
                <ImageMinus aria-hidden="true" />
                移除封面
              </SheetRow>
            </>
          ) : (
            <SheetRow
              disabled={saving}
              onClick={() => {
                onUpdate({ cover: DEFAULT_NOTE_COVER });
                setOpen(false);
              }}
            >
              <ImagePlus aria-hidden="true" />
              添加封面
            </SheetRow>
          )}
          <SheetRow disabled={saving} onClick={() => openAfterClose(onManageTags)}>
            <Tag aria-hidden="true" />
            <span className="flex-1">管理标签</span>
            {note.tags.length > 0 && (
              <span className="text-sm tabular-nums text-text-muted">{note.tags.length} 个</span>
            )}
          </SheetRow>
          <SheetRow disabled={saving} onClick={() => openAfterClose(onEditSeries)}>
            <Library aria-hidden="true" />
            文章系列
          </SheetRow>
          <SheetSeparator />
          <SheetRow
            disabled={saving}
            className="text-destructive-foreground hover:bg-destructive [&>svg]:text-destructive-foreground"
            onClick={() => openAfterClose(onRecycle)}
          >
            <Trash2 aria-hidden="true" />
            移入回收站
          </SheetRow>
        </div>
      </SheetContent>
    </Sheet>
  );
}
