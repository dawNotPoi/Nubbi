import clsx from "clsx";
import { useAtomValue, useSetAtom } from "jotai";
import { PropsWithChildren, useEffect, useRef, useState } from "react";
import { useIsMobile } from "@/hooks/useIsMobile";
import {
  mobileSideBarOpenedAtom,
  sideBarOpenedAtom,
} from "@/store/atom/common";

/**
 * 管理桌面侧栏宽度和收起后的悬浮唤回，并在账号菜单打开时保持悬浮层可用。
 * @param props 侧栏内容、样式和菜单打开状态。
 * @returns 响应式侧栏容器。
 */
export default function ResizeTab({
  children,
  className,
  holdOpen = false,
}: PropsWithChildren<{ className?: string; holdOpen?: boolean }>) {
  const [sidebarWidth, setSidebarWidth] = useState(264);
  const [isResizing, setIsResizing] = useState(false);
  const [desktopHovered, setDesktopHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMobile = useIsMobile();
  const sidebarRef = useRef<HTMLElement>(null);
  const startXRef = useRef(0);
  const startWidthRef = useRef(0);

  /** 从当前宽度开始拖动，后续通过窗口事件连续调整。 */
  const startResizing = (e: React.MouseEvent) => {
    if (isMobile || sidebarRef.current == null) return null;
    setIsResizing(true);
    startXRef.current = e.clientX;
    startWidthRef.current = sidebarRef.current.getBoundingClientRect().width;
  };

  // 拖动期间暂时锁定文本选择，结束或失焦时恢复。
  useEffect(() => {
    if (!isResizing) return;
    const previousCursor = document.body.style.cursor;
    const previousUserSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const handleMouseMove = (event: MouseEvent) => {
      const diff = event.clientX - startXRef.current;
      setSidebarWidth(
        Math.max(240, Math.min(400, startWidthRef.current + diff)),
      );
    };
    const handleMouseUp = () => {
      setIsResizing(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("blur", handleMouseUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("blur", handleMouseUp);
      document.body.style.cursor = previousCursor;
      document.body.style.userSelect = previousUserSelect;
    };
  }, [isResizing]);

  const sideBarOpened = useAtomValue(sideBarOpenedAtom);
  const mobileSideBarOpened = useAtomValue(mobileSideBarOpenedAtom);
  const setMobileSideBarOpened = useSetAtom(mobileSideBarOpenedAtom);
  const desktopCollapsed = !isMobile && !sideBarOpened;
  const opened = isMobile
    ? mobileSideBarOpened
    : sideBarOpened || desktopHovered || holdOpen || focusWithin;

  /** 清理尚未生效的悬停切换，避免快速移动时先关后开。 */
  const cancelHover = (): void => {
    if (hoverTimer.current !== null) clearTimeout(hoverTimer.current);
    hoverTimer.current = null;
  };

  /**
   * 用短延迟区分经过边缘和明确预览，关闭同样留出移动到菜单的时间。
   * @param visible 是否显示临时侧栏。
   * @returns 无返回值。
   */
  const scheduleHover = (visible: boolean): void => {
    cancelHover();
    hoverTimer.current = setTimeout(() => setDesktopHovered(visible), visible ? 200 : 250);
  };

  useEffect(() => () => {
    if (hoverTimer.current !== null) clearTimeout(hoverTimer.current);
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setDesktopHovered(false);
      setFocusWithin(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [isMobile, sideBarOpened]);

  useEffect(() => {
    if (!isMobile || !mobileSideBarOpened) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobile, mobileSideBarOpened]);

  const sideBar = (
    <aside
      ref={sidebarRef}
      aria-hidden={!opened}
      inert={!opened}
      onFocusCapture={(event) => {
        setFocusWithin(event.target.matches(":focus-visible"));
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocusWithin(false);
      }}
      aria-label={isMobile ? "移动端侧边栏" : "侧边栏"}
      className={clsx(
        "h-full overflow-hidden bg-sidebar",
        isMobile
          ? "fixed inset-y-0 left-0 z-50 w-[min(92vw,360px)] max-w-[360px] overscroll-contain rounded-r-panel shadow-2xl transition-transform duration-200 ease-out"
          : "relative",
        desktopCollapsed &&
          "rounded-panel border border-border-toolbar shadow-popover",
        isMobile && !opened && "pointer-events-none -translate-x-full",
      )}
      style={isMobile ? undefined : { width: "100%" }}
    >
      <div className={clsx("h-full min-w-0", className)}>{children}</div>
      {!isMobile && sideBarOpened ? (
        <div
          role="separator"
          aria-label="调整侧边栏宽度"
          aria-orientation="vertical"
          aria-valuemin={240}
          aria-valuemax={400}
          aria-valuenow={Math.round(sidebarWidth)}
          tabIndex={0}
          onMouseDown={startResizing}
          onKeyDown={(event) => {
            const widths: Record<string, number> = {
              ArrowLeft: sidebarWidth - 16,
              ArrowRight: sidebarWidth + 16,
              Home: 240,
              End: 400,
            };
            if (!(event.key in widths)) return;
            event.preventDefault();
            setSidebarWidth(Math.max(240, Math.min(400, widths[event.key])));
          }}
          className={clsx(
            "group/resize absolute inset-y-0 right-0 z-10 flex w-2 cursor-col-resize justify-end outline-none focus-visible:bg-bg-selected",
          )}
        >
          <span className={clsx("h-full w-px bg-border-row transition-colors group-hover/resize:bg-border-button-hover group-focus-visible/resize:bg-text-muted", isResizing && "bg-text-muted")} />
        </div>
      ) : null}
    </aside>
  );

  return (
    <>
      {isMobile && opened ? (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[1px] md:hidden"
          onClick={() => setMobileSideBarOpened(false)}
        />
      ) : null}
      {!isMobile && !sideBarOpened ? (
        <div
          aria-hidden="true"
          className="fixed inset-y-0 left-0 z-30 w-2"
          onMouseEnter={() => scheduleHover(true)}
          onMouseLeave={() => scheduleHover(false)}
        />
      ) : null}
      {desktopCollapsed ? (
        <div
          onMouseEnter={() => { cancelHover(); setDesktopHovered(true); }}
          onMouseLeave={() => scheduleHover(false)}
          className={clsx(
            "fixed bottom-3 left-0 top-3 z-40 box-border pl-2 transition-[opacity,transform,translate] duration-150 ease-out motion-reduce:transition-none",
            opened
              ? "translate-x-0 opacity-100"
              : "pointer-events-none -translate-x-2 opacity-0",
          )}
          style={{ width: sidebarWidth + 8 }}
        >
          {sideBar}
        </div>
      ) : isMobile ? (
        sideBar
      ) : (
        <div
          className={clsx("relative h-full shrink-0", !isResizing && "transition-[width] duration-200 motion-reduce:transition-none")}
          style={{ width: sideBarOpened ? sidebarWidth : 0 }}
        >
          {sideBar}
        </div>
      )}
    </>
  );
}
