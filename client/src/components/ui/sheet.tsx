import * as React from "react";
import { Drawer } from "@base-ui/react/drawer";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Nubbi 的移动端 Sheet 基础组件。
 * 基于 Base UI Drawer，统一焦点管理、软件键盘、向下滑动关闭与安全区。
 * @param props 抽屉状态、滑动方向及静态或函数形式的内容。
 * @returns 包含软件键盘上下文的抽屉。
 */
const Sheet = ({
  swipeDirection = "down",
  children,
  ...props
}: React.ComponentProps<typeof Drawer.Root>): React.ReactElement => (
  <Drawer.Root swipeDirection={swipeDirection} {...props}>
    {(payload) => (
      <Drawer.VirtualKeyboardProvider>
        {typeof children === "function" ? children(payload) : children}
      </Drawer.VirtualKeyboardProvider>
    )}
  </Drawer.Root>
);

/** 关联当前面板的打开操作。 */
const SheetTrigger = Drawer.Trigger;
/** 触发当前面板的关闭流程。 */
const SheetClose = Drawer.Close;

/**
 * 面板主体，协调遮罩与内容的挂载。
 * @param props 面板内容、头部、关闭入口和挂载位置。
 * @param ref 面板主体元素。
 * @returns 包含遮罩和焦点管理的面板。
 */
const SheetContent = React.forwardRef<
  React.ComponentRef<typeof Drawer.Popup>,
  React.ComponentPropsWithoutRef<typeof Drawer.Popup> & {
    showClose?: boolean;
    /** 嵌套时同时调整遮罩和内容层，默认高于普通对话框。 */
    zIndexBase?: number;
    /** 将嵌套面板保留在外层原生模态框内。 */
    portalContainer?: HTMLElement | null;
    /** 固定在滚动正文之外的标题区域。 */
    header?: React.ReactNode;
  }
>(function SheetContent(
  { className, children, header, showClose = false, portalContainer, zIndexBase, ...props },
  ref,
) {
  const viewportZIndex = zIndexBase === undefined ? "calc(var(--z-sheet) + 1)" : zIndexBase + 1;

  return (
    <Drawer.Portal container={portalContainer ?? undefined}>
      <Drawer.Backdrop
        className="nubbi-sheet-backdrop fixed inset-0 bg-[var(--modal-backdrop)]"
        style={{ zIndex: zIndexBase ?? "var(--z-sheet)" }}
        onClick={(event) => event.stopPropagation()}
      />
      <Drawer.Viewport
        className="fixed inset-0 flex items-end justify-center"
        style={{ zIndex: viewportZIndex }}
        onClick={(event) => event.stopPropagation()}
      >
        <Drawer.Popup
          {...props}
          ref={ref}
          className={cn(
            "nubbi-sheet-popup relative flex max-h-[calc(100dvh-32px)] w-full max-w-[640px] flex-col overflow-hidden rounded-t-sheet border border-b-0 border-border-row bg-surface shadow-[var(--shadow-sheet)] outline-none",
            showClose && !header && "[--sheet-close-space:3rem]",
            className,
          )}
        >
          <div
            aria-hidden="true"
            className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-border-button"
          />
          {showClose ? (
            <Drawer.Close
              aria-label="关闭"
              className="group absolute top-4 right-2 grid size-11 place-items-center rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring motion-safe:transition-transform motion-safe:active:scale-[var(--press-scale-icon)]"
            >
              <span className="grid size-7 place-items-center rounded-full bg-bg-hover text-text-muted group-hover:text-text-primary">
                <X aria-hidden="true" className="size-4" />
              </span>
            </Drawer.Close>
          ) : null}
          {header ? (
            <div className={cn("shrink-0 px-4 pb-2 pt-3", showClose && "pr-16")}>{header}</div>
          ) : null}
          <Drawer.Content
            className={cn(
              "min-h-0 flex-auto overflow-y-auto overscroll-contain px-4 pt-3",
              "[--sheet-bottom-space:max(16px,calc(env(safe-area-inset-bottom)+var(--drawer-keyboard-inset,0px)))]",
              "scroll-pb-[var(--sheet-bottom-space)] pb-[var(--sheet-bottom-space)]",
            )}
          >
            {children}
          </Drawer.Content>
          {!showClose && <Drawer.Close className="sr-only">关闭</Drawer.Close>}
        </Drawer.Popup>
      </Drawer.Viewport>
    </Drawer.Portal>
  );
});
SheetContent.displayName = "SheetContent";

/**
 * 为面板标题、说明与操作保留统一布局。
 * @param props 面板头部的内容及原生属性。
 * @returns 面板头部容器。
 */
const SheetHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement => (
  <div
    className={cn(
      "mb-3 flex min-h-10 flex-col justify-center gap-1 pr-[var(--sheet-close-space,0px)]",
      className,
    )}
    {...props}
  />
);

/**
 * 为辅助技术提供面板的可访问标题。
 * @param props 标题文字和原生属性。
 * @param ref 面板标题元素。
 * @returns 面板的可访问标题。
 */
const SheetTitle = React.forwardRef<
  React.ComponentRef<typeof Drawer.Title>,
  React.ComponentPropsWithoutRef<typeof Drawer.Title>
>(function SheetTitle({ className, ...props }, ref) {
  return (
    <Drawer.Title
      {...props}
      ref={ref}
      className={cn("text-[17px] font-semibold leading-6 text-text-primary", className)}
    />
  );
});
SheetTitle.displayName = "SheetTitle";

/**
 * 为面板补充可被辅助技术读取的说明。
 * @param props 描述文字和原生属性。
 * @param ref 面板说明元素。
 * @returns 面板的可访问说明。
 */
const SheetDescription = React.forwardRef<
  React.ComponentRef<typeof Drawer.Description>,
  React.ComponentPropsWithoutRef<typeof Drawer.Description>
>(function SheetDescription({ className, ...props }, ref) {
  return (
    <Drawer.Description
      {...props}
      ref={ref}
      className={cn("text-[13px] leading-5 text-text-muted", className)}
    />
  );
});
SheetDescription.displayName = "SheetDescription";

/**
 * 面板内的可操作行，复用统一的图标与文字布局。
 * @param props 行内容和按钮交互属性。
 * @param ref 当前行的按钮元素。
 * @returns 可操作的面板行。
 */
const SheetRow = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(
  function SheetRow({ className, children, type, ...props }, ref) {
    return (
      <button
        {...props}
        ref={ref}
        type={type ?? "button"}
        className={cn(
          "flex min-h-12 w-full items-center gap-3 rounded-control px-2.5 text-left text-[15px] font-normal text-text-primary transition-colors row-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-45 [&>svg]:size-5 [&>svg]:shrink-0 [&>svg]:text-text-subtle",
          className,
        )}
      >
        {children}
      </button>
    );
  },
);
SheetRow.displayName = "SheetRow";

/**
 * 将相关抽屉操作收在同一张分组卡内，行焦点环向内绘制以免被圆角裁切。
 * @param props 同一组内的操作行与可选无障碍属性。
 * @returns 带细边框和行间分隔的操作组。
 */
function SheetGroup({ className, ...props }: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return (
    <div
      className={cn(
        "divide-y divide-border-row overflow-hidden rounded-panel border border-border-row bg-surface [&_button]:rounded-none [&_button]:focus-visible:ring-inset",
        className,
      )}
      {...props}
    />
  );
}

/**
 * 划分面板中语义独立的操作组。
 * @param props 分隔元素的样式及原生属性。
 * @returns 面板分隔线。
 */
const SheetSeparator = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement => (
  <div className={cn("my-2 h-px bg-border-row", className)} {...props} />
);

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetGroup,
  SheetHeader,
  SheetRow,
  SheetSeparator,
  SheetTitle,
  SheetTrigger,
};
