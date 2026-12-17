import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetRow,
  SheetTitle,
} from "@/components/ui/sheet";
import { Check, Eye, ImagePlus, Tag } from "lucide-react";
import { type ReactElement, useRef } from "react";

type MobileNoteDetailSheetProps = {
  hasCover: boolean;
  hasTags: boolean;
  open: boolean;
  published: boolean;
  title: string;
  onAddCover: () => void;
  onAddTag: () => void;
  onOpenChange: (open: boolean) => void;
  onPublishedChange: (published: boolean) => void;
};

/**
 * 显示手机笔记属性，并在属性抽屉关闭后进入标签编辑。
 * @param props 当前笔记属性与对应的操作回调。
 * @returns 手机笔记操作抽屉。
 */
export default function MobileNoteDetailSheet({
  hasCover,
  hasTags,
  onAddCover,
  onAddTag,
  onOpenChange,
  onPublishedChange,
  open,
  published,
  title,
}: MobileNoteDetailSheetProps): ReactElement {
  const openTagsAfterClose = useRef(false);
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(isOpen) => {
        if (isOpen || !openTagsAfterClose.current) return;
        openTagsAfterClose.current = false;
        onAddTag();
      }}
    >
      <SheetContent showClose>
        <SheetHeader>
          <SheetTitle className="truncate">{title}</SheetTitle>
          <SheetDescription>笔记属性</SheetDescription>
        </SheetHeader>

        <section className="space-y-0.5">
          <SheetRow onClick={() => onPublishedChange(!published)}>
            <Eye />
            <span className="flex-1">公开发布</span>
            <span className="grid size-6 place-items-center text-[var(--brand)]">
              {published ? <Check className="size-[18px]" strokeWidth={2.2} /> : null}
            </span>
          </SheetRow>
          {!hasCover ? (
            <SheetRow
              onClick={() => {
                onOpenChange(false);
                onAddCover();
              }}
            >
              <ImagePlus />
              <span>添加封面</span>
            </SheetRow>
          ) : null}
          {!hasTags ? (
            <SheetRow
              onClick={() => {
                openTagsAfterClose.current = true;
                onOpenChange(false);
              }}
            >
              <Tag />
              <span>添加标签</span>
            </SheetRow>
          ) : null}
        </section>
      </SheetContent>
    </Sheet>
  );
}
