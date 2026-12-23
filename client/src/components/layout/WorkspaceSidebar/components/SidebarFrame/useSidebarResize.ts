import {
  useEffect,
  useRef,
  useState,
  type KeyboardEventHandler,
  type MouseEventHandler,
  type RefObject,
} from "react";

const DEFAULT_WIDTH = 264;
const MIN_WIDTH = 240;
const MAX_WIDTH = 400;
const KEYBOARD_STEP = 16;

interface SidebarResize {
  sidebarRef: RefObject<HTMLElement | null>;
  sidebarWidth: number;
  isResizing: boolean;
  handleProps: {
    "aria-valuemin": number;
    "aria-valuemax": number;
    "aria-valuenow": number;
    onKeyDown: KeyboardEventHandler<HTMLDivElement>;
    onMouseDown: MouseEventHandler<HTMLDivElement>;
  };
}

/** 让鼠标拖动和键盘调节共用同一组宽度边界。 */
function clampWidth(width: number): number {
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, width));
}

/**
 * 管理桌面侧栏宽度，拖动起点以面板的实际可见宽度为准。
 * @returns 侧栏元素引用、布局宽度与分隔条需要的交互属性。
 */
export function useSidebarResize(): SidebarResize {
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_WIDTH);
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLElement>(null);
  const startXRef = useRef(0);
  const startWidthRef = useRef(0);

  /**
   * 只在桌面显示的分隔条上开始拖动。
   * @param event 分隔条上的鼠标按下事件。
   * @returns 无返回值。
   */
  const startResizing: MouseEventHandler<HTMLDivElement> = (event) => {
    if (!sidebarRef.current) return;
    startXRef.current = event.clientX;
    startWidthRef.current = sidebarRef.current.getBoundingClientRect().width;
    setIsResizing(true);
  };

  /**
   * 方向键按固定步长调整，起始键与结束键直接移动到宽度边界。
   * @param event 聚焦分隔条时的按键事件。
   * @returns 无返回值。
   */
  const resizeByKey: KeyboardEventHandler<HTMLDivElement> = (event) => {
    const widths: Record<string, number> = {
      ArrowLeft: sidebarWidth - KEYBOARD_STEP,
      ArrowRight: sidebarWidth + KEYBOARD_STEP,
      Home: MIN_WIDTH,
      End: MAX_WIDTH,
    };
    const nextWidth = widths[event.key];
    if (typeof nextWidth !== "number") return;
    event.preventDefault();
    setSidebarWidth(clampWidth(nextWidth));
  };

  // 拖动期间暂时锁定文本选择，结束或失焦时恢复。
  useEffect(() => {
    if (!isResizing) return;
    const previousCursor = document.body.style.cursor;
    const previousUserSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    /**
     * 按拖动起点计算侧栏宽度，并将宽度限制在允许范围内。
     * @param event 当前窗口的鼠标移动事件。
     * @returns 无返回值。
     */
    const handleMouseMove = (event: MouseEvent): void => {
      const diff = event.clientX - startXRef.current;
      setSidebarWidth(clampWidth(startWidthRef.current + diff));
    };
    /**
     * 鼠标松开或窗口失焦时结束拖动，触发监听器清理。
     * @returns 无返回值。
     */
    const handleMouseUp = (): void => {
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

  return {
    sidebarRef,
    sidebarWidth,
    isResizing,
    handleProps: {
      "aria-valuemin": MIN_WIDTH,
      "aria-valuemax": MAX_WIDTH,
      "aria-valuenow": Math.round(sidebarWidth),
      onMouseDown: startResizing,
      onKeyDown: resizeByKey,
    },
  };
}
