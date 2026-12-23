import { useEffect, useRef, useState, type FocusEventHandler, type RefObject } from "react";

const PREVIEW_EDGE_WIDTH = 24;

interface PreviewOptions {
  desktopCollapsed: boolean;
  sidebarRef: RefObject<HTMLElement | null>;
  sidebarWidth: number;
}

interface SidebarPreview {
  previewRef: RefObject<HTMLDivElement | null>;
  previewVisible: boolean;
  onFocusCapture: FocusEventHandler<HTMLElement>;
  onBlurCapture: FocusEventHandler<HTMLElement>;
}

/**
 * 桌面侧栏收起后，通过边缘悬停临时打开，并在键盘焦点进入时保持可见。
 * @param options 侧栏折叠状态、面板元素及实际宽度。
 * @returns 预览区域引用、临时可见状态和焦点监听。
 */
export function useSidebarPreview({
  desktopCollapsed,
  sidebarRef,
  sidebarWidth,
}: PreviewOptions): SidebarPreview {
  const [desktopHovered, setDesktopHovered] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!desktopCollapsed) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let region: "edge" | "drawer" | null = null;

    /** 经过边缘时快速响应，离开时留出移向弹出菜单的时间。 */
    const scheduleHover = (visible: boolean): void => {
      clearTimeout(timer);
      timer = setTimeout(() => setDesktopHovered(visible), visible ? 60 : 250);
    };

    /** 被动检测正文边缘，鼠标点击仍交给边缘下方的页面控件。 */
    const detectEdge = (event: PointerEvent): void => {
      if (event.pointerType !== "mouse") return;
      const layer = previewRef.current;
      const drawer = sidebarRef.current;
      if (!layer || !drawer) return;
      const bounds = layer.getBoundingClientRect();
      const x = event.clientX - bounds.left;
      const inLayer =
        x >= 0 && x < bounds.width && event.clientY >= bounds.top && event.clientY < bounds.bottom;
      let next: typeof region = null;
      if (inLayer && !drawer.inert && x < sidebarWidth + 8) {
        // 滑入途中按最终宽度接住鼠标，避免指针比动画先到而误收回。
        next = "drawer";
      }
      if (!next && inLayer && x < PREVIEW_EDGE_WIDTH) next = "edge";
      if (next === region) return;
      region = next;
      if (next === "drawer") {
        clearTimeout(timer);
        setDesktopHovered(true);
      } else {
        scheduleHover(next === "edge");
      }
    };
    /** 鼠标离开窗口时也结束边缘预览。 */
    const leaveWindow = (event: PointerEvent): void => {
      if (event.relatedTarget || event.pointerType !== "mouse") return;
      region = null;
      scheduleHover(false);
    };
    window.addEventListener("pointermove", detectEdge, { passive: true });
    window.addEventListener("pointerout", leaveWindow);
    return () => {
      window.removeEventListener("pointermove", detectEdge);
      window.removeEventListener("pointerout", leaveWindow);
      clearTimeout(timer);
    };
  }, [desktopCollapsed, sidebarRef, sidebarWidth]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setDesktopHovered(false);
      setFocusWithin(false);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [desktopCollapsed]);

  return {
    previewRef,
    previewVisible: desktopHovered || focusWithin,
    onFocusCapture: (event) => {
      setFocusWithin(event.target.matches(":focus-visible"));
    },
    onBlurCapture: (event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocusWithin(false);
    },
  };
}
