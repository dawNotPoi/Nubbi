import { forwardRef, useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useEditorMode } from "../../editorModeContext";
import { useVisualViewport } from "../../hooks/useVisualViewport";
import { editorOverlayHost } from "../../model/viewport";
import SuggestionList, { type SuggestionListProps, type SuggestionListRef } from "./SuggestionList";

const GAP = 6;
const VIEWPORT_PADDING = 12;
const MAX_MENU_HEIGHT = 408;

/** 定位命令浮层所需的选区信息与列表参数。 */
export interface SuggestionPopoverProps extends SuggestionListProps {
  clientRect?: (() => DOMRect | null) | null;
  onClickOutside?: () => void;
}

/**
 * 在当前编辑器的焦点边界内择优向上或向下展开，给软键盘和格式栏留出实际空间。
 * @param props 命令范围、候选项、光标锚点和退出回调。
 * @param ref 供建议插件转交键盘事件的列表引用。
 * @returns 避让可视区边界的命令列表，空查询且无候选时不渲染。
 */
const SuggestionPopover = forwardRef<SuggestionListRef, SuggestionPopoverProps>((props, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { mode, editable } = useEditorMode();
  const viewport = useVisualViewport();
  const { clientRect, onClickOutside, ...listProps } = props;
  const { editor, items, query } = listProps;
  const hasContent = items.length > 0 || Boolean(listProps.message || query?.trim());
  const host = editorOverlayHost(editor.view.dom);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const anchor = container?.parentElement;
    if (!container || !anchor || !hasContent || !editable) return;
    const root = editor.view.dom.closest<HTMLElement>(".dn-editor");
    let frame = 0;

    /** 以实际滚动高度判断能否完整展开。键盘弹起或页面平移后重新夹紧两个方向。 */
    const position = (): void => {
      frame = 0;
      if (editor.isDestroyed) return;
      const rect = clientRect?.();
      if (!rect) {
        container.style.visibility = "hidden";
        return;
      }
      const { offsetLeft, offsetTop, width, height } = viewport;
      const origin = anchor.getBoundingClientRect();
      const bounds = host === document.body ? null : host.getBoundingClientRect();
      const toolbar =
        mode === "touch"
          ? parseFloat(root?.style.getPropertyValue("--editor-toolbar-height") ?? "") || 0
          : 0;
      const x0 = Math.max(offsetLeft, bounds?.left ?? offsetLeft) + VIEWPORT_PADDING;
      const x1 = Math.min(offsetLeft + width, bounds?.right ?? Infinity) - VIEWPORT_PADDING;
      const y0 = Math.max(offsetTop, bounds?.top ?? offsetTop) + VIEWPORT_PADDING;
      const y1 =
        Math.min(offsetTop + height, bounds?.bottom ?? Infinity) - toolbar - VIEWPORT_PADDING;
      container.style.maxWidth = `${Math.max(0, x1 - x0)}px`;
      const menu = container.firstElementChild;
      const chrome = container.offsetHeight - (menu?.clientHeight ?? 0);
      const desired = Math.min((menu?.scrollHeight ?? 0) + chrome, MAX_MENU_HEIGHT);
      const below = Math.max(0, y1 - Math.max(y0, rect.bottom + GAP));
      const above = Math.max(0, Math.min(y1, rect.top - GAP) - y0);
      const placeBelow = below >= desired || below >= above;
      const maxHeight = Math.min(MAX_MENU_HEIGHT, placeBelow ? below : above);
      const top = placeBelow
        ? Math.max(y0, rect.bottom + GAP)
        : Math.min(y1, rect.top - GAP) - Math.min(desired, maxHeight);
      const left = Math.max(x0, Math.min(rect.left, x1 - container.offsetWidth));
      container.style.left = `${left - origin.left}px`;
      container.style.top = `${top - origin.top}px`;
      container.style.maxHeight = `${maxHeight}px`;
      container.style.visibility = maxHeight > chrome && x1 > x0 ? "visible" : "hidden";
    };

    /** 滚动列表本身无需重新定位外层。 */
    const schedule = (event?: Event): void => {
      if (event?.target instanceof Node && container.contains(event.target)) return;
      if (!frame) frame = requestAnimationFrame(position);
    };
    position();
    const observer = new ResizeObserver(() => schedule());
    observer.observe(container);
    if (root) observer.observe(root);
    window.addEventListener("scroll", schedule, true);
    host.addEventListener("transitionend", schedule);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, true);
      host.removeEventListener("transitionend", schedule);
    };
  }, [clientRect, editable, editor, hasContent, host, items, mode, query, viewport]);

  useEffect(() => {
    if (!editable) {
      onClickOutside?.();
      return;
    }
    /** 鼠标、触控笔和触摸统一按按下位置关闭，保留菜单内的点击命令。 */
    function closeOutside(event: PointerEvent): void {
      if (editor.isDestroyed || !(event.target instanceof Node)) return;
      if (!containerRef.current?.contains(event.target)) {
        onClickOutside?.();
      }
    }
    document.addEventListener("pointerdown", closeOutside, true);
    return () => document.removeEventListener("pointerdown", closeOutside, true);
  }, [editable, editor, onClickOutside]);

  if (!hasContent || !editable) return null;
  return createPortal(
    <div className="dn-editor__suggestion-anchor">
      <div ref={containerRef} data-editor-mode={mode} className="dn-editor__slash-command-popover">
        <SuggestionList ref={ref} {...listProps} />
      </div>
    </div>,
    host,
  );
});

export default SuggestionPopover;
