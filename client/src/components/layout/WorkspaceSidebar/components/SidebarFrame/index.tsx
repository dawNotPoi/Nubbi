import clsx from "clsx";
import { useAtom, useAtomValue } from "jotai";
import { type ReactElement, type PropsWithChildren, useEffect } from "react";
import { useIsMobile } from "@/hooks/useIsMobile";
import { mobileSidebarOpenedAtom, sidebarOpenedAtom } from "@/store/atom/common";
import { useSidebarPreview } from "./useSidebarPreview";
import { useSidebarResize } from "./useSidebarResize";

/**
 * 管理桌面侧栏宽度和收起后的悬浮唤回，并在账号菜单打开时保持悬浮层可用。
 * @param props 侧栏内容、样式和菜单打开状态。
 * @returns 响应式侧栏容器。
 */
export default function SidebarFrame({
  children,
  className,
  holdOpen = false,
}: PropsWithChildren<{ className?: string; holdOpen?: boolean }>): ReactElement {
  const isMobile = useIsMobile();
  const sidebarOpened = useAtomValue(sidebarOpenedAtom);
  const [mobileSidebarOpened, setMobileSidebarOpened] = useAtom(mobileSidebarOpenedAtom);
  const desktopCollapsed = !isMobile && !sidebarOpened;
  const { sidebarRef, sidebarWidth, isResizing, handleProps } = useSidebarResize();
  const { previewRef, previewVisible, onFocusCapture, onBlurCapture } = useSidebarPreview({
    desktopCollapsed,
    sidebarRef,
    sidebarWidth,
  });
  const opened = isMobile ? mobileSidebarOpened : sidebarOpened || holdOpen || previewVisible;

  useEffect(() => {
    if (!isMobile || !mobileSidebarOpened) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobile, mobileSidebarOpened]);

  const sidebar = (
    <aside
      ref={sidebarRef}
      data-surface="sidebar"
      aria-hidden={!opened}
      inert={!opened}
      onFocusCapture={onFocusCapture}
      onBlurCapture={onBlurCapture}
      aria-label={isMobile ? "移动端侧边栏" : "侧边栏"}
      className={clsx(
        desktopCollapsed ? "nubbi-sidebar-flyout" : "h-full overflow-hidden",
        "bg-sidebar",
        isMobile
          ? "fixed inset-y-0 left-0 z-50 w-[min(92vw,360px)] max-w-[360px] overscroll-contain rounded-r-panel shadow-2xl transition-transform duration-200 ease-out"
          : "relative",
        desktopCollapsed && "rounded-panel border border-border-default shadow-popover",
        isMobile && !opened && "pointer-events-none -translate-x-full",
      )}
      style={isMobile ? undefined : { width: "100%" }}
    >
      <div className={clsx("h-full min-w-0", className)}>{children}</div>
      {!isMobile && sidebarOpened ? (
        <div
          role="separator"
          aria-label="调整侧边栏宽度"
          aria-orientation="vertical"
          tabIndex={0}
          {...handleProps}
          className="group/resize absolute inset-y-0 right-0 z-10 flex w-2 cursor-col-resize justify-end outline-none focus-visible:bg-bg-selected"
        >
          <span
            className={clsx(
              "h-full w-px bg-border-row transition-colors group-hover/resize:bg-border-button-hover group-focus-visible/resize:bg-text-muted",
              isResizing && "bg-text-muted",
            )}
          />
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
          onClick={() => setMobileSidebarOpened(false)}
        />
      ) : null}
      {isMobile ? (
        sidebar
      ) : (
        <>
          <div
            aria-hidden="true"
            className={clsx(
              "shrink-0",
              !isResizing && "transition-[width] duration-200 motion-reduce:transition-none",
            )}
            style={{ width: sidebarOpened ? sidebarWidth : 0 }}
          />
          <div
            ref={previewRef}
            className="nubbi-sidebar-preview"
            data-docked={sidebarOpened || undefined}
          >
            <div
              className="nubbi-sidebar-slide"
              data-open={opened || undefined}
              style={{ width: sidebarWidth }}
            >
              {sidebar}
            </div>
          </div>
        </>
      )}
    </>
  );
}
