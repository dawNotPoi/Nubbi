import { useLayoutEffect, useState } from "react";
import { readEditorViewport, type EditorViewport } from "../model/viewport";

/**
 * 键盘动画和视口平移经常同时发生，同帧事件只读取一次最终几何信息。
 * @returns 当前可见宽高、相对布局视口的偏移和底部遮挡。
 */
export function useVisualViewport(): EditorViewport {
  const [viewport, setViewport] = useState(readEditorViewport);
  useLayoutEffect(() => {
    const visual = window.visualViewport;
    let frame = 0;

    /** 避免相同尺寸的连续滚动事件触发工具重绘。 */
    function refresh(): void {
      frame = 0;
      const next = readEditorViewport();
      setViewport((prev) =>
        prev.width === next.width &&
        prev.height === next.height &&
        prev.offsetTop === next.offsetTop &&
        prev.offsetLeft === next.offsetLeft &&
        prev.keyboardInset === next.keyboardInset
          ? prev
          : next,
      );
    }

    /** 将键盘和旋转事件合并到下一帧。 */
    function schedule(): void {
      if (!frame) frame = requestAnimationFrame(refresh);
    }

    visual?.addEventListener("resize", schedule);
    visual?.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      visual?.removeEventListener("resize", schedule);
      visual?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return viewport;
}
