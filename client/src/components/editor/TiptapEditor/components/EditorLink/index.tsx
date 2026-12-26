import { type ReactElement, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import type { Editor } from "@tiptap/core";
import { useEditorMode } from "../../editorModeContext";
import { editorOverlayHost } from "../../model/viewport";
import LinkPopover from "../LinkPopover";
import { articleAddress, canOpenLink, changeLink, openLink } from "./link";
import { useLinkTarget } from "./useLinkTarget";
import "./style.css";

interface EditorLinkProps {
  editor: Editor;
  onOpenChange: (open: boolean) => void;
}

/**
 * 每篇正文只挂载一次链接交互，行内保留原生标记，操作条挂在正文外的同一焦点边界。
 * @param props 编辑器和通知其他选区菜单避让的回调。
 * @returns 当前链接的操作条，没有目标时不生成节点。
 */
export default function EditorLink({ editor, onOpenChange }: EditorLinkProps): ReactElement | null {
  const { editable, onNotify, articles } = useEditorMode();
  const { anchor, panel, dismiss, hold, leave } = useLinkTarget(editor);
  const open = !!anchor && !editor.isDestroyed;
  // 保留表格菜单插件及其滚动监听，浮条关闭后仍可沿用原选区。
  useLayoutEffect(() => onOpenChange(open), [open, onOpenChange]);
  if (!anchor || editor.isDestroyed) return null;
  const href = anchor.getAttribute("href") ?? "";
  const address = articleAddress(href, articles?.origin);

  const apply = (value: string | null): void => {
    if (changeLink(editor, anchor, value)) dismiss();
    else onNotify?.({ tone: "warning", message: "请检查链接地址" });
  };

  const returnToLink = (): void => {
    if (editor.isEditable) editor.view.focus();
    else anchor.focus({ preventScroll: true });
    dismiss();
  };

  return createPortal(
    <div className="dn-editor__link-anchor">
      <LinkPopover
        ref={panel}
        owner={editor.instanceId}
        href={href}
        onOpen={canOpenLink(address) ? () => openLink(address) : undefined}
        onApply={editable ? apply : undefined}
        onDismiss={returnToLink}
        onPointerEnter={hold}
        onPointerLeave={leave}
      />
    </div>,
    editorOverlayHost(editor.view.dom),
  );
}
