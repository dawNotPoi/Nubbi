import { useEffect, useRef, useState } from "react";

/**
 * 跟踪笔记横向溢出，并让翻页、尺寸变化和减少动画偏好保持一致。
 * @param itemCount 当前展示条目数，数据变化后重新测量。
 * @returns 滚动容器引用、首尾状态和翻页动作。
 */
export function useNoteCarousel(itemCount: number) {
  const ref = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ previous: false, next: false });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    /** 根据实际溢出更新首尾按钮，容忍小数像素误差。 */
    const measure = () => setEdges({
      previous: element.scrollLeft > 2,
      next: element.scrollWidth - element.clientWidth - element.scrollLeft > 2,
    });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", measure);
    };
  }, [itemCount]);

  /**
   * 每次翻动一张卡片，减少动画模式下立即定位。
   * @param direction 翻动方向。
   * @returns 无返回值。
   */
  const scroll = (direction: -1 | 1): void => {
    const element = ref.current;
    if (!element) return;
    const card = element.firstElementChild;
    const step = (card?.getBoundingClientRect().width || 304) + 16;
    element.scrollBy({ left: step * direction, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };

  return { ref, ...edges, scroll };
}
