import type { Editor, EditorEvents } from "@tiptap/core";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { useEditorMode } from "../../editorModeContext";
import { articleAddress, caretLink, findLink, openLink } from "./link";
import { useLinkPosition } from "./useLinkPosition";

const HOVER_DELAY = 150;
const LEAVE_DELAY = 180;

interface LinkTarget {
  anchor: HTMLAnchorElement | null;
  panel: RefObject<HTMLDivElement | null>;
  dismiss: () => void;
  hold: () => void;
  leave: () => void;
}

/**
 * 在编辑器根节点统一处理链接的悬停、光标和点按，不改写正文 DOM。
 * @param editor 浮条所属的编辑器。
 * @returns 当前锚点、浮条引用和跨越浮条间隙时使用的延迟操作。
 */
export function useLinkTarget(editor: Editor): LinkTarget {
  const { mode, editable, articles } = useEditorMode();
  const hover = mode === "desktop" && editable;
  const [anchor, setAnchor] = useState<HTMLAnchorElement | null>(null);
  const timer = useRef(0);
  const hold = useCallback(() => window.clearTimeout(timer.current), []);
  const show = useCallback(
    (link: HTMLAnchorElement | null): void => {
      hold();
      setAnchor(link);
    },
    [hold],
  );
  const dismiss = useCallback(() => show(null), [show]);
  const panel = useLinkPosition(editor, anchor, dismiss);
  const leave = useCallback((): void => {
    if (!hover) return;
    hold();
    // 快速划过或按 Esc 后移出链接时，不能再用原地的光标唤回已关闭的浮条。
    if (!panel.current) return;
    timer.current = window.setTimeout(() => {
      if (editor.isDestroyed || !panel.current || panel.current.matches(":focus-within, :hover"))
        return;
      show(caretLink(editor));
    }, LEAVE_DELAY);
  }, [editor, hover, hold, panel, show]);

  useEffect(() => {
    if (editor.isDestroyed) return;
    const root = editor.view.dom;
    const doc = root.ownerDocument;
    const controller = new AbortController();
    const { signal } = controller;

    /** 只读正文依靠浏览器选区，不要求 ProseMirror 同步阅读时的划选。 */
    const hasSelection = (): boolean => {
      if (editable) return !editor.state.selection.empty;
      const selection = doc.getSelection();
      return !!selection && !selection.isCollapsed && root.contains(selection.anchorNode);
    };

    /** 触屏点击后选区可能晚一帧才同步。只保留点中的链接，不用键盘移动触发新浮条。 */
    const followCaret = (): void => {
      if (!editable) return;
      const link = caretLink(editor);
      if (hover || !link) show(link);
      else setAnchor((current) => (current === link ? current : null));
    };
    const onTransaction = ({ transaction }: EditorEvents["transaction"]): void => {
      if (!hover && transaction.docChanged) dismiss();
      else if (transaction.selectionSet || transaction.docChanged) followCaret();
    };
    editor.on("transaction", onTransaction);
    editor.on("focus", followCaret);

    if (hover) {
      // 浮条移除时浏览器也会对下方的链接派发 pointerover，只有实际移动才开始计时。
      let hovered: HTMLAnchorElement | null = null;
      root.addEventListener(
        "pointermove",
        (event) => {
          if (
            event.pointerType !== "mouse" ||
            event.buttons ||
            panel.current?.matches(":focus-within")
          )
            return;
          if (event.target instanceof Node && hovered?.contains(event.target)) return;
          const link = findLink(root, event.target);
          hovered = link;
          if (!link || hasSelection()) return;
          hold();
          timer.current = window.setTimeout(() => {
            if (!editor.isDestroyed && root.contains(link) && !hasSelection()) show(link);
          }, HOVER_DELAY);
        },
        { signal },
      );
      root.addEventListener(
        "pointerout",
        (event) => {
          if (event.pointerType !== "mouse" || !hovered) return;
          if (event.relatedTarget instanceof Node && hovered.contains(event.relatedTarget)) return;
          hovered = null;
          leave();
        },
        { signal },
      );
    }

    // ProseMirror 按 Ctrl / Cmd 单击会选中整个父块。在捕获阶段仅拦截链接上的修饰键按下。
    root.addEventListener(
      "mousedown",
      (event) => {
        if (mode !== "desktop" || event.button !== 0 || !(event.ctrlKey || event.metaKey)) return;
        if (findLink(root, event.target, true)) event.preventDefault();
      },
      { capture: true, signal },
    );

    /** 普通按下仍由编辑器定位光标，只在点击阶段接管浏览器导航。 */
    root.addEventListener(
      "click",
      (event) => {
        const link = findLink(root, event.target, true);
        if (!link) return;
        event.preventDefault();
        if (event.button !== 0) return;
        if (mode === "desktop" && (event.ctrlKey || event.metaKey)) {
          dismiss();
          openLink(articleAddress(link.getAttribute("href") ?? "", articles?.origin));
          return;
        }
        if (link.textContent?.trim() && !hasSelection()) show(link);
      },
      { signal },
    );
    root.addEventListener(
      "auxclick",
      (event) => {
        const link = findLink(root, event.target, true);
        if (!link || event.button !== 1) return;
        event.preventDefault();
        openLink(articleAddress(link.getAttribute("href") ?? "", articles?.origin));
      },
      { signal },
    );

    doc.addEventListener(
      "pointerdown",
      (event) => {
        if (event.target instanceof Node && !panel.current?.contains(event.target)) dismiss();
      },
      { capture: true, signal },
    );
    doc.addEventListener(
      "focusin",
      (event) => {
        const target = event.target;
        if (
          target instanceof Node &&
          target !== root &&
          !findLink(root, target) &&
          !panel.current?.contains(target)
        )
          dismiss();
      },
      { signal },
    );
    doc.addEventListener(
      "selectionchange",
      () => {
        if (hasSelection()) dismiss();
      },
      { signal },
    );
    root.addEventListener(
      "keydown",
      (event) => {
        if (!panel.current || event.isComposing || event.keyCode === 229) return;
        if (
          event.key === "Tab" &&
          !event.defaultPrevented &&
          !event.shiftKey &&
          (caretLink(editor) || findLink(root, event.target))
        ) {
          const first = panel.current.querySelector<HTMLButtonElement>("button:not(:disabled)");
          if (!first) return;
          event.preventDefault();
          first.focus({ preventScroll: true });
        }
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          dismiss();
        }
      },
      { signal },
    );

    return () => {
      hold();
      controller.abort();
      editor.off("transaction", onTransaction);
      editor.off("focus", followCaret);
    };
  }, [editor, editable, hover, mode, dismiss, hold, leave, panel, show, articles]);

  return { anchor, panel, dismiss, hold, leave };
}
