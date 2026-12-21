import { useEffect, useRef, useState } from "react";

interface NoteCarousel {
  scroll: (direction: -1 | 1) => void;
  overflow: boolean;
  previous: boolean;
  next: boolean;
  ref: React.RefObject<HTMLUListElement | null>;
}

/**
 * 跟踪笔记横向溢出，并让翻页、尺寸变化和减少动画偏好保持一致。
 * @param itemCount 当前展示条目数，数据变化后重新测量。
 * @returns 滚动容器引用、首尾状态和翻页动作。
 */
export function useNoteCarousel(itemCount: number): NoteCarousel {
  const ref = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ overflow: false, previous: false, next: false });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    /** 根据实际溢出更新首尾按钮，容忍小数像素误差。 */
    const measure = (): void => {
      const remaining = element.scrollWidth - element.clientWidth;
      const overflow = remaining > 2;
      const previous = overflow && element.scrollLeft > 2;
      const next = overflow && remaining - element.scrollLeft > 2;
      setEdges((current) =>
        current.overflow === overflow && current.previous === previous && current.next === next
          ? current
          : { overflow, previous, next },
      );
    };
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
   * 按列表当前可见宽度翻页，由原生滚动吸附对齐卡片。
   * @param direction 翻动方向。
   * @returns 无返回值。
   */
  const scroll = (direction: -1 | 1): void => {
    const element = ref.current;
    if (!element) return;
    element.scrollBy({
      left: element.clientWidth * direction,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  };

  return { ref, ...edges, scroll };
}
