import { useCallback, useEffect, useRef, useState } from "react";
import type { DragEvent, MouseEvent, PointerEvent, RefObject } from "react";

const DRAG_THRESHOLD_PX = 6;
const MAX_FADE_PX = 72;

interface DragSession {
  pointerId: number;
  startX: number;
  startScrollLeft: number;
  moved: boolean;
}

interface NoteCarousel {
  ref: RefObject<HTMLUListElement | null>;
  overflow: boolean;
  dragging: boolean;
  handlers: {
    onPointerDown: (event: PointerEvent<HTMLUListElement>) => void;
    onPointerMove: (event: PointerEvent<HTMLUListElement>) => void;
    onPointerUp: (event: PointerEvent<HTMLUListElement>) => void;
    onPointerCancel: (event: PointerEvent<HTMLUListElement>) => void;
    onLostPointerCapture: () => void;
    onClickCapture: (event: MouseEvent<HTMLUListElement>) => void;
    onDragStart: (event: DragEvent<HTMLUListElement>) => void;
  };
}

/**
 * 按当前左右可滚距离生成平滑透明渐变遮罩，直接写入元素样式以避免滚动时频繁触发重渲染。
 * @param leftFade 左侧渐隐宽度（像素）。
 * @param rightFade 右侧渐隐宽度（像素）。
 * @returns CSS mask-image 渐变字符串，两侧均无需渐隐时返回空串。
 */
const buildMaskImage = (leftFade: number, rightFade: number): string => {
  if (leftFade <= 0 && rightFade <= 0) return "";
  const stops: string[] =
    leftFade > 0
      ? [
          "transparent 0px",
          `rgba(0, 0, 0, 0.22) ${(leftFade * 0.25).toFixed(1)}px`,
          `rgba(0, 0, 0, 0.68) ${(leftFade * 0.58).toFixed(1)}px`,
          `#000 ${leftFade.toFixed(1)}px`,
        ]
      : ["#000 0px"];
  if (rightFade > 0) {
    stops.push(
      `#000 calc(100% - ${rightFade.toFixed(1)}px)`,
      `rgba(0, 0, 0, 0.68) calc(100% - ${(rightFade * 0.58).toFixed(1)}px)`,
      `rgba(0, 0, 0, 0.22) calc(100% - ${(rightFade * 0.25).toFixed(1)}px)`,
      "transparent 100%",
    );
  } else {
    stops.push("#000 100%");
  }
  return `linear-gradient(to right, ${stops.join(", ")})`;
};

/**
 * 跟踪笔记横向溢出、动态更新透明渐变遮罩，并提供不误触卡片点击的鼠标拖拽横向滚动。
 * @param itemCount 当前展示条目数，数据变化后重新测量。
 * @returns 滚动容器引用、溢出状态、拖拽态与指针事件处理器。
 */
export function useNoteCarousel(itemCount: number): NoteCarousel {
  const ref = useRef<HTMLUListElement>(null);
  const dragRef = useRef<DragSession | null>(null);
  const suppressClickRef = useRef(false);
  const resetClickTimerRef = useRef<number | null>(null);
  const [overflow, setOverflow] = useState(false);
  const [dragging, setDragging] = useState(false);

  const clearResetTimer = useCallback((): void => {
    if (resetClickTimerRef.current !== null) {
      window.clearTimeout(resetClickTimerRef.current);
      resetClickTimerRef.current = null;
    }
  }, []);

  /** 结束本次拖拽并在下一宏任务释放点击拦截，防止鼠标在容器外松手时吞掉下次正常点击。 */
  const finishDrag = useCallback(
    (pointerId?: number): void => {
      const session = dragRef.current;
      if (!session) return;
      if (pointerId !== undefined && session.pointerId !== pointerId) return;
      const wasMoved = session.moved;
      dragRef.current = null;
      const element = ref.current;
      if (element && element.hasPointerCapture(session.pointerId)) {
        element.releasePointerCapture(session.pointerId);
      }
      if (wasMoved) {
        setDragging(false);
        clearResetTimer();
        resetClickTimerRef.current = window.setTimeout(() => {
          suppressClickRef.current = false;
          resetClickTimerRef.current = null;
        }, 0);
      }
    },
    [clearResetTimer],
  );

  useEffect(() => clearResetTimer, [clearResetTimer]);

  /** 按元素当前滚动与溢出状态同步透明渐变遮罩，供 scroll 回调和拖拽帧内共用。 */
  const syncScrollMetrics = useCallback((element: HTMLUListElement): void => {
    const remaining = element.scrollWidth - element.clientWidth;
    const hasOverflow = remaining > 2;
    const leftFade =
      hasOverflow && element.scrollLeft > 1 ? Math.min(MAX_FADE_PX, element.scrollLeft) : 0;
    const rightRemaining = remaining - element.scrollLeft;
    const rightFade =
      hasOverflow && rightRemaining > 1 ? Math.min(MAX_FADE_PX, rightRemaining) : 0;
    const mask = buildMaskImage(leftFade, rightFade);
    element.style.maskImage = mask;
    element.style.webkitMaskImage = mask;
    setOverflow((current) => (current === hasOverflow ? current : hasOverflow));
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = (): void => syncScrollMetrics(element);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", measure);
      element.style.maskImage = "";
      element.style.webkitMaskImage = "";
    };
  }, [itemCount, syncScrollMetrics]);

  /** 仅接管鼠标左键拖拽，触屏和触控板继续使用浏览器原生横向滑动。 */
  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLUListElement>): void => {
      if (event.pointerType !== "mouse" || event.button !== 0 || !overflow) return;
      const element = ref.current;
      if (!element) return;
      clearResetTimer();
      suppressClickRef.current = false;
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startScrollLeft: element.scrollLeft,
        moved: false,
      };
    },
    [clearResetTimer, overflow],
  );

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLUListElement>): void => {
      const session = dragRef.current;
      const element = ref.current;
      if (!session || !element || session.pointerId !== event.pointerId) return;
      if ((event.buttons & 1) === 0) {
        finishDrag(event.pointerId);
        return;
      }
      const deltaX = event.clientX - session.startX;
      if (!session.moved) {
        if (Math.abs(deltaX) < DRAG_THRESHOLD_PX) return;
        session.moved = true;
        suppressClickRef.current = true;
        setDragging(true);
        if (!element.hasPointerCapture(event.pointerId)) {
          element.setPointerCapture(event.pointerId);
        }
      }
      element.scrollLeft = session.startScrollLeft - deltaX;
      syncScrollMetrics(element);
    },
    [finishDrag, syncScrollMetrics],
  );

  const onPointerUp = useCallback(
    (event: PointerEvent<HTMLUListElement>): void => {
      finishDrag(event.pointerId);
    },
    [finishDrag],
  );

  const onPointerCancel = useCallback(
    (event: PointerEvent<HTMLUListElement>): void => {
      finishDrag(event.pointerId);
    },
    [finishDrag],
  );

  const onLostPointerCapture = useCallback((): void => {
    finishDrag();
  }, [finishDrag]);

  /** 拖拽松手后拦截紧随其后的 click，避免误打开卡片。 */
  const onClickCapture = useCallback(
    (event: MouseEvent<HTMLUListElement>): void => {
      if (!suppressClickRef.current) return;
      clearResetTimer();
      suppressClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
    [clearResetTimer],
  );

  /** 阻止头像图片等子元素触发浏览器原生拖拽幽灵，避免打断横向拖滚。 */
  const onDragStart = useCallback((event: DragEvent<HTMLUListElement>): void => {
    event.preventDefault();
  }, []);

  return {
    ref,
    overflow,
    dragging,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onLostPointerCapture,
      onClickCapture,
      onDragStart,
    },
  };
}
