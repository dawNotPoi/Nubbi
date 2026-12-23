import { useRef, type TouchEventHandler } from "react";

interface PhotoSwipeHandlers {
  onTouchStart: TouchEventHandler;
  onTouchEnd: TouchEventHandler;
  onTouchCancel: () => void;
  onClickCapture: (event: React.MouseEvent) => void;
}

/**
 * 仅将单指的水平划动用于翻页，竖向浏览和多指手势由浏览器处理。
 * @param step 翻页方向回调。
 * @returns 可直接应用于图片展示区域的触摸事件。
 */
export function usePhotoSwipe(step: (direction: number) => void): PhotoSwipeHandlers {
  const start = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(0);
  /**
   * 只记录单指操作的起点，避免把多指手势当作翻页。
   * @param event 图片上的触摸开始事件。
   * @returns 无返回值。
   */
  const onTouchStart: TouchEventHandler = (event) => {
    suppressClick.current = 0;
    const t = event.touches[0];
    start.current = event.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
  };
  /**
   * 横向滑动足够远时翻页，短暂屏蔽手势产生的额外点击。
   * @param event 图片上的触摸结束事件。
   * @returns 无返回值。
   */
  const onTouchEnd: TouchEventHandler = (event) => {
    const from = start.current;
    start.current = null;
    if (!from || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - from.x;
    const dy = event.changedTouches[0].clientY - from.y;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    suppressClick.current = performance.now() + 400;
    step(dx < 0 ? 1 : -1);
  };
  return {
    onTouchStart,
    onTouchEnd,
    onTouchCancel: () => {
      start.current = null;
    },
    onClickCapture: (event: React.MouseEvent) => {
      if (performance.now() < suppressClick.current) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
  };
}
