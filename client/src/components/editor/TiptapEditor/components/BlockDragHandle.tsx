import DragHandle from "@tiptap/extension-drag-handle-react";
import { NodeSelection } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { GripVertical } from "lucide-react";
import { useEffect, useRef, type ReactElement } from "react";

const HANDLE_POSITION = { placement: "left" as const, strategy: "absolute" as const };
const HANDLE_SIZE = 32;
const EDGE_SIZE = 48;

/**
 * 靠近滚动边缘时持续移动承载整篇文档的容器，指针仍在正文中部时交还浏览器。
 * @param content 正在拖动区块的编辑器根节点。
 * @returns 释放本次拖动的监听和滚动帧。
 */
function followDrag(content: HTMLElement): () => void {
  let parent = content.parentElement;
  while (parent && !/^(auto|scroll)$/.test(getComputedStyle(parent).overflowY)) {
    parent = parent.parentElement;
  }
  const container = parent;
  let frame = 0;
  let step = 0;
  content.classList.add("dn-editor__content--dragging");

  /** 到达滚动边界时停止请求下一帧。 */
  function scroll(): void {
    frame = 0;
    if (!container || !step) return;
    const before = container.scrollTop;
    container.scrollTop += step;
    if (container.scrollTop !== before) frame = requestAnimationFrame(scroll);
  }

  /** 根据指针到滚动容器边缘的距离决定方向和速度。 */
  function track(event: DragEvent): void {
    step = 0;
    if (!container || !(event.target instanceof Node) || !container.contains(event.target)) return;
    const { top, bottom } = container.getBoundingClientRect();
    const fromTop = event.clientY - top;
    const fromBottom = bottom - event.clientY;
    const distance = Math.min(fromTop, fromBottom);
    if (distance < 0 || distance >= EDGE_SIZE) return;
    step = Math.ceil((EDGE_SIZE - distance) / 4) * (fromTop < fromBottom ? -1 : 1);
    if (!frame) frame = requestAnimationFrame(scroll);
  }

  /** 拖出文档时停止边缘滚动，返回后由 dragover 重新计算。 */
  function leave(event: DragEvent): void {
    if (!(event.relatedTarget instanceof Node) || !container?.contains(event.relatedTarget))
      step = 0;
  }

  /** 松手、取消和编辑器卸载共用同一个清理入口。 */
  function stop(): void {
    cancelAnimationFrame(frame);
    content.classList.remove("dn-editor__content--dragging");
    document.removeEventListener("dragover", track, true);
    container?.removeEventListener("dragleave", leave);
    document.removeEventListener("drop", stop, true);
    document.removeEventListener("dragend", stop, true);
  }

  document.addEventListener("dragover", track, true);
  container?.addEventListener("dragleave", leave);
  document.addEventListener("drop", stop, true);
  document.addEventListener("dragend", stop, true);
  return stop;
}

/**
 * 点击和原生拖动共用 Tiptap 命中的区块，保持列表层级和撤销历史。
 * @param props 可编辑的 Tiptap 实例。
 * @returns 正文左侧的区块手柄。
 */
export function BlockDragHandle({ editor }: { editor: Editor }): ReactElement {
  const target = useRef(-1);
  const stopDrag = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => stopDrag.current?.(), [editor]);

  return (
    <DragHandle
      editor={editor}
      nested={{
        edgeDetection: "none",
        rules: [
          {
            id: "document-block-or-list-item",
            evaluate: ({ depth, node }) => (depth > 1 && node.type.name !== "listItem" ? 1000 : 0),
          },
        ],
      }}
      computePositionConfig={HANDLE_POSITION}
      onNodeChange={({ pos }) => {
        target.current = pos;
      }}
      getReferencedVirtualElement={() => {
        const pos = target.current;
        const element = pos < 0 ? null : editor.view.nodeDOM(pos);
        if (!(element instanceof HTMLElement)) return null;
        return {
          getBoundingClientRect: () => {
            const rect = element.getBoundingClientRect();
            const style = getComputedStyle(element);
            const lineHeight = parseFloat(style.lineHeight) || HANDLE_SIZE;
            // 列表的缩进容纳原生标记，手柄用该层列表的外边缘定位，高度仍取当前项首行。
            const left =
              element instanceof HTMLLIElement && element.parentElement
                ? element.parentElement.getBoundingClientRect().left
                : rect.left;
            return new DOMRect(
              left,
              rect.top + parseFloat(style.paddingTop),
              rect.right - left,
              Math.min(lineHeight, rect.height),
            );
          },
        };
      }}
      onElementDragStart={() => {
        stopDrag.current?.();
        stopDrag.current = followDrag(editor.view.dom);
      }}
      onElementDragEnd={() => stopDrag.current?.()}
    >
      <button
        type="button"
        className="dn-editor__drag-handle tool-feedback"
        aria-label="选中区块，拖动以移动"
        onClick={() => {
          const pos = target.current;
          const { state, view } = editor;
          const node = pos >= 0 && pos < state.doc.content.size ? state.doc.nodeAt(pos) : null;
          if (!node || !NodeSelection.isSelectable(node)) return;
          view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, pos)));
          view.focus();
        }}
      >
        <GripVertical size={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </DragHandle>
  );
}
