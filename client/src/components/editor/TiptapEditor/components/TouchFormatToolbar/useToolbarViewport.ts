import type { Editor, EditorEvents } from "@tiptap/core";
import { useLayoutEffect, useRef, type RefObject } from "react";
import { useVisualViewport } from "../../hooks/useVisualViewport";
import { editorOverlayHost, findEditorScroller } from "../../model/viewport";
import { BLOCK_REORDER } from "../../touchReorder/history";

/**
 * 将底栏限定在键盘上方的可见区，按实际遮挡量给正文留出滚动空间。
 * @param editor 当前聚焦的编辑器。
 * @returns 挂在当前模态层内的单行工具栏引用。
 */
export function useToolbarViewport(editor: Editor): RefObject<HTMLDivElement | null> {
  const toolbar = useRef<HTMLDivElement>(null);
  const viewport = useVisualViewport();
  useLayoutEffect(() => {
    const host = editor.view.dom.closest<HTMLElement>(".dn-editor");
    return () => {
      host?.removeAttribute("data-toolbar-visible");
      host?.style.removeProperty("--editor-toolbar-height");
      host?.style.removeProperty("--editor-bottom-inset");
    };
  }, [editor]);

  useLayoutEffect(() => {
    const bar = toolbar.current;
    const anchor = bar?.parentElement;
    if (!bar || !anchor || editor.isDestroyed) return;
    const { view } = editor;
    const host = view.dom.closest<HTMLElement>(".dn-editor");
    if (!host) return;
    const scroller = findEditorScroller(view.dom);
    const dialog = editorOverlayHost(view.dom);
    const { offsetTop, offsetLeft, width, height, keyboardInset } = viewport;
    let frame = 0;
    let visibleBottom = 0;

    /** 只随光标或可视区变更补偿滚动，不干扰手指主动翻阅长文。 */
    const revealCaret = (): void => {
      frame = 0;
      if (
        view.isDestroyed ||
        !view.hasFocus() ||
        !view.state.selection.empty ||
        host.hasAttribute("data-reordering")
      )
        return;
      const caret = view.coordsAtPos(view.state.selection.head);
      const top = Math.max(offsetTop, scroller.getBoundingClientRect().top);
      if (visibleBottom - top < caret.bottom - caret.top + 16) return;
      if (caret.bottom > visibleBottom - 8) scroller.scrollTop += caret.bottom - visibleBottom + 8;
      else if (caret.top < top + 8) scroller.scrollTop -= top + 8 - caret.top;
    };

    /** 输入和选区移动可能在同一帧多次发生。 */
    const scheduleCaret = (): void => {
      if (!frame) frame = requestAnimationFrame(revealCaret);
    };

    /** 拖动释放保留用户浏览到的落点，单步按钮和普通输入才主动跟随光标。 */
    const followInput = ({ transaction }: EditorEvents["selectionUpdate"]): void => {
      if (transaction.getMeta(BLOCK_REORDER) && !transaction.scrolledIntoView) return;
      scheduleCaret();
    };

    /** 父抽屉的变换会改变固定定位原点，使用实测原点消除偏移。 */
    const position = (): void => {
      const origin = anchor.getBoundingClientRect();
      const bounds = dialog === document.body ? null : dialog.getBoundingClientRect();
      const left = Math.max(offsetLeft, bounds?.left ?? offsetLeft);
      const right = Math.min(offsetLeft + width, bounds?.right ?? Infinity);
      const bottom = Math.min(offsetTop + height, bounds?.bottom ?? Infinity);
      const scrollBottom =
        scroller === document.documentElement
          ? window.innerHeight
          : scroller.getBoundingClientRect().bottom;
      bar.style.width = `${Math.max(0, right - left)}px`;
      bar.style.transform = `translate3d(${left - origin.left}px,${bottom - origin.top}px,0)`;
      bar.toggleAttribute("data-keyboard", keyboardInset > 0);
      const barHeight = bar.offsetHeight;
      visibleBottom = Math.min(bottom - barHeight, scrollBottom);
      host.setAttribute("data-toolbar-visible", "");
      host.style.setProperty("--editor-toolbar-height", `${barHeight}px`);
      host.style.setProperty(
        "--editor-bottom-inset",
        `${Math.max(0, scrollBottom - visibleBottom)}px`,
      );
      scheduleCaret();
    };

    position();
    const observer = new ResizeObserver(position);
    observer.observe(bar);
    if (scroller !== document.documentElement) observer.observe(scroller);
    if (dialog !== document.body) dialog.addEventListener("transitionend", position);
    editor.on("selectionUpdate", followInput);
    editor.on("update", followInput);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      dialog.removeEventListener("transitionend", position);
      editor.off("selectionUpdate", followInput);
      editor.off("update", followInput);
    };
  }, [editor, viewport]);
  return toolbar;
}
