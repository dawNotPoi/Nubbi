import type { EditorImagePanelProps } from "@/components/editor/TiptapEditor";
import Popover from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { ReactElement } from "react";

/**
 * 图片节点只提供内容和开关，宿主负责复用当前应用的焦点管理与弹层层级。
 * @param props 图片面板的触发器、模式、标题及内容。
 * @returns 触控抽屉或桌面浮层。
 */
export default function NoteImagePanel({
  open,
  touch,
  title,
  compact,
  trigger,
  children,
  onOpenChange,
}: EditorImagePanelProps): ReactElement {
  if (touch) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetTrigger render={trigger} />
        <SheetContent showClose header={<SheetTitle>{title}</SheetTitle>}>
          {children}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Popover
      ariaLabel={title}
      open={open}
      onOpen={() => onOpenChange(true)}
      onClose={() => onOpenChange(false)}
      trigger={trigger}
      className={compact ? "w-44" : "w-[min(20rem,calc(100vw-24px))]"}
    >
      {children}
    </Popover>
  );
}
