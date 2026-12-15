import { useRef, type TouchEventHandler } from "react";

/**
 * 仅将单指的水平划动用于翻页，竖向浏览和多指手势由浏览器处理。
 * @param step 翻页方向回调。
 * @returns 可直接应用于图片展示区域的触摸事件。
 */
export function usePhotoSwipe(step: (direction: number) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(0);
  const onTouchStart: TouchEventHandler = event => {
    suppressClick.current = 0;
    const t = event.touches[0];
    start.current = event.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
  };
  const onTouchEnd: TouchEventHandler = event => {
    const from = start.current;
    start.current = null;
    if (!from || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - from.x;
    const dy = event.changedTouches[0].clientY - from.y;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    suppressClick.current = performance.now() + 400;
    step(dx < 0 ? 1 : -1);
  };
  return { onTouchStart, onTouchEnd, onTouchCancel: () => { start.current = null; },
    onClickCapture: (event: React.MouseEvent) => {
      if (performance.now() < suppressClick.current) { event.preventDefault(); event.stopPropagation(); }
    } };
}
