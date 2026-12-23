import { Popover as BasePopover } from "@base-ui/react/popover";
import {
  isValidElement,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/** 项目浮层接口，定位和焦点交给 Base UI。 */
export interface PopoverProps {
  /** 浮层处于原生模态框时，挂载到同一顶层容器。 */
  portalContainer?: HTMLElement | null;
  /** 为没有独立标题的弹出面板提供名称。 */
  ariaLabel?: string;
  trigger: ReactNode;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  offset?: BasePopover.Positioner.Props["sideOffset"];
  initialFocus?: BasePopover.Popup.Props["initialFocus"];
  matchTriggerWidth?: boolean;
  /** 整组控件共用一个面板时，以组底边定位，组内操作可继续编辑。 */
  anchorGroup?: RefObject<HTMLElement | null>;
  onOpen?: () => void;
  onClose?: () => void;
  open?: boolean;
  onClickOutside?: () => void;
}
/**
 * 共享非模态浮层，保留编辑器与目标选择器的业务控制接口。
 * @param props 触发内容、受控状态、定位和内容。
 * @returns 自动避让视口且支持键盘关闭的浮层。
 */
export function Popover({
  trigger,
  children,
  className,
  style,
  offset = 6,
  initialFocus,
  matchTriggerWidth = false,
  anchorGroup,
  onOpen,
  onClose,
  open,
  onClickOutside,
  portalContainer,
  ariaLabel,
}: PopoverProps): ReactElement {
  const element = isValidElement<{ asChild?: boolean }>(trigger) ? trigger : <span>{trigger}</span>;
  return (
    <BasePopover.Root
      open={open}
      onOpenChange={(next, details) => {
        const target =
          details.reason === "focus-out" && details.event instanceof FocusEvent
            ? details.event.relatedTarget
            : details.event.target;
        if (
          !next &&
          (details.reason === "outside-press" || details.reason === "focus-out") &&
          target instanceof Node &&
          anchorGroup?.current?.contains(target)
        ) {
          details.cancel();
          return;
        }
        if (next) onOpen?.();
        else {
          onClose?.();
          onClickOutside?.();
        }
      }}
    >
      <BasePopover.Trigger
        render={element}
        nativeButton={
          element.type === "button" || (element.type === Button && !element.props?.asChild)
        }
      />
      <BasePopover.Portal container={portalContainer ?? undefined}>
        <BasePopover.Positioner
          anchor={anchorGroup}
          align="start"
          sideOffset={offset}
          collisionPadding={12}
          collisionAvoidance={anchorGroup ? { side: "none", align: "shift" } : undefined}
          className="z-[var(--z-popover)] data-[anchor-hidden]:invisible"
          style={{ "--popover-available-height": "var(--available-height)" } as CSSProperties}
        >
          <BasePopover.Popup
            aria-label={ariaLabel}
            initialFocus={initialFocus}
            className={cn(
              "max-h-[var(--available-height)] min-w-24 overflow-auto rounded-panel border border-border-row bg-surface p-2 text-text-primary shadow-[var(--shadow-popover)] outline-none",
              className,
            )}
            style={{ width: matchTriggerWidth ? "var(--anchor-width)" : undefined, ...style }}
            onClick={(event) => event.stopPropagation()}
          >
            {children}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
export default Popover;
