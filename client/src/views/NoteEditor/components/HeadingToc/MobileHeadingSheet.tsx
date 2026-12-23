import MobileHeaderActionButton from "@/components/layout/mobile/MobileHeaderActionButton";
import { Sheet, SheetContent, SheetRow, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { ListTree } from "lucide-react";
import { useRef, useState, type ReactElement } from "react";
import type { HeadingNavigation } from "./useHeadingNavigation";

/**
 * 打开时将当前章节带入可见范围，跳转只改变正文滚动位置，不聚焦编辑器或唤起键盘。
 * @param props 标题层级、当前阅读章节与正文跳转动作。
 * @returns 位于手机顶栏的目录按钮与章节抽屉。
 */
export default function MobileHeadingSheet({
  headings,
  activeIndex,
  jumpToHeading,
}: HeadingNavigation): ReactElement {
  const [open, setOpen] = useState(false);
  const active = useRef<HTMLButtonElement>(null);
  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(visible) => {
        if (visible) active.current?.scrollIntoView({ block: "nearest" });
      }}
    >
      <SheetTrigger render={<MobileHeaderActionButton label="正文目录" icon={ListTree} />} />
      <SheetContent className="max-h-[82dvh]" showClose header={<SheetTitle>正文目录</SheetTitle>}>
        <nav aria-label="正文目录" className="space-y-0.5">
          {headings.map((heading, index) => {
            const current = activeIndex === index;
            return (
              <SheetRow
                key={heading.pos}
                ref={current ? active : undefined}
                aria-current={current ? "location" : undefined}
                className={cn(
                  "py-2 leading-5",
                  current ? "bg-bg-selected font-medium text-brand" : "text-text-muted",
                )}
                style={{ paddingInlineStart: 10 + (heading.level - 1) * 14 }}
                onClick={() => {
                  jumpToHeading(index);
                  setOpen(false);
                }}
              >
                <span className="min-w-0 break-words">{heading.text}</span>
              </SheetRow>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
