import { Selection } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { useEffect, useState } from "react";

/**
 * 不修改侧栏偏好和编辑器实例，外层 Esc 等浮层与编辑器先处理。
 * @param editor 当前笔记编辑器。
 * @param mobile 手机布局暂时停用专注视图。
 * @param editingProperties 当前是否正在编辑文档属性。
 * @returns 实际专注状态及切换入口。
 */
export function useWritingFocus(
  editor: Editor | null,
  mobile: boolean,
  editingProperties: boolean,
): {
  focused: boolean;
  toggle: () => void;
} {
  const [enabled, setEnabled] = useState(false);
  const focused = enabled && !mobile;
  useEffect(() => {
    if (!focused || editingProperties) return;
    /** 先清空标题或正文选区，避免一次按键跨过两个交互层。 */
    const escape = (event: KeyboardEvent): void => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229
      )
        return;
      if (
        document.querySelector(
          '[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],.pswp--open,.dn-editor__slash-command-popover',
        )
      )
        return;
      const target = event.target;
      if (target instanceof HTMLTextAreaElement && target.selectionStart !== target.selectionEnd) {
        target.setSelectionRange(target.selectionEnd, target.selectionEnd);
      } else if (editor && !editor.isDestroyed && !editor.state.selection.empty) {
        const { state, view } = editor;
        view.dispatch(state.tr.setSelection(Selection.near(state.selection.$to, -1)));
      } else {
        setEnabled(false);
      }
      event.preventDefault();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [editingProperties, editor, focused]);
  return { focused, toggle: () => setEnabled((current) => !current) };
}
