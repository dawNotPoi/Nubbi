import { type RefObject, useLayoutEffect, useRef } from "react";
import type { Editor } from "@tiptap/core";
import { editorOverlayHost, findEditorScroller, readEditorViewport } from "../../model/viewport";

const GUTTER = 8;
const GAP = 6;

/**
 * 按链接在正文滚动区和可视键盘上方的位置摆放浮条，对话框内按自身定位原点换算。
 * @param editor 当前编辑器。
 * @param anchor 显示中的链接。
 * @param dismiss 锚点离开可视区后的关闭回调。
 * @returns 用于测量和定位浮条的元素引用。
 */
export function useLinkPosition(
  editor: Editor,
  anchor: HTMLAnchorElement | null,
  dismiss: () => void,
): RefObject<HTMLDivElement | null> {
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const bar = panel.current;
    const origin = bar?.parentElement;
    if (!anchor || !bar || !origin || editor.isDestroyed) return;
    const content = editor.view.dom;
    const root = content.closest<HTMLElement>(".dn-editor");
    const scroller = findEditorScroller(content);
    const host = editorOverlayHost(content);
    const table = anchor.closest(".tableWrapper");
    let frame = 0;

    /** 先判断锚点是否仍可见，避免将离屏链接的操作吸在窗口边缘。 */
    const position = (): void => {
      frame = 0;
      if (!content.contains(anchor)) return dismiss();
      const viewport = readEditorViewport();
      const bounds =
        scroller === document.documentElement ? null : scroller.getBoundingClientRect();
      const toolbar = parseFloat(root?.style.getPropertyValue("--editor-bottom-inset") ?? "") || 0;
      const left = Math.max(viewport.offsetLeft, bounds?.left ?? 0);
      const right = Math.min(viewport.offsetLeft + viewport.width, bounds?.right ?? Infinity);
      const top = Math.max(viewport.offsetTop, bounds?.top ?? 0);
      const bottom = Math.min(
        viewport.offsetTop + viewport.height,
        (bounds?.bottom ?? window.innerHeight) - toolbar,
      );
      const rect = anchor.getBoundingClientRect();
      const clip = table?.getBoundingClientRect();
      if (
        rect.bottom <= top ||
        rect.top >= bottom ||
        rect.right <= Math.max(left, clip?.left ?? left) ||
        rect.left >= Math.min(right, clip?.right ?? right)
      )
        return dismiss();

      bar.style.maxWidth = `${Math.max(0, right - left - 2 * GUTTER)}px`;
      const { width, height } = bar.getBoundingClientRect();
      const offset = origin.getBoundingClientRect();
      const above = rect.top - top;
      const below = bottom - rect.bottom;
      const flip = below < height + GAP + GUTTER && above > below;
      const y = flip ? rect.top - height - GAP : rect.bottom + GAP;
      const x = anchor.getClientRects()[0]?.left ?? rect.left;
      bar.style.left = `${Math.max(left + GUTTER, Math.min(x, right - GUTTER - width)) - offset.left}px`;
      bar.style.top = `${Math.max(top + GUTTER, Math.min(y, bottom - GUTTER - height)) - offset.top}px`;
      bar.style.visibility = "visible";
    };

    const schedule = (): void => {
      if (!frame) frame = requestAnimationFrame(position);
    };
    position();
    const observer = new ResizeObserver(schedule);
    observer.observe(bar);
    observer.observe(content);
    observer.observe(scroller);
    // 捕获阶段也覆盖宽表的横向滚动和正文外层滚动。
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);
    host.addEventListener("transitionend", schedule);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
      host.removeEventListener("transitionend", schedule);
    };
  }, [anchor, editor, dismiss]);
  return panel;
}
