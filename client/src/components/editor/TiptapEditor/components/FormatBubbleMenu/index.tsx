import { useLayoutEffect, useRef, useState, type ReactElement } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { TextSelection } from "@tiptap/pm/state";
import { findTable } from "@tiptap/pm/tables";
import { BubbleMenu } from "@tiptap/react/menus";
import { editorOverlayHost, findEditorScroller } from "../../model/viewport";
import TableMenu from "./TableMenu";
import TextFormatMenu from "./TextFormatMenu";

type FormatBubbleMenuProps = {
  editor: Editor | null | undefined;
  linkOpen: boolean;
};

/**
 * 根据编辑器选区显示适用的文本或表格操作。
 * @param props 当前编辑器实例。
 * @returns 选区浮层，暂不可用时为空。
 */
const FormatBubbleMenu = ({ editor, linkOpen }: FormatBubbleMenuProps): ReactElement | null => {
  // 选区更新带延迟。切换模式后，到期的旧回调不能把空菜单重新挂到正文或弹窗。
  const mounted = useRef(false);
  const [scrollTarget, setScrollTarget] = useState<HTMLElement | Window>();
  const textMenu = useRef<HTMLDivElement>(null);
  const tableMenu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    mounted.current = true;
    // 严格模式会先清理再注册同一浮层。旧注册延迟一帧移除元素，保留选区时需接回仍可见的菜单。
    const frame = requestAnimationFrame(() => {
      if (!editor || editor.isDestroyed || !editor.isEditable) return;
      const scroller = findEditorScroller(editor.view.dom);
      setScrollTarget(scroller === document.documentElement ? window : scroller);
      if (!editor.view.hasFocus()) return;
      for (const menu of [textMenu.current, tableMenu.current]) {
        if (
          menu &&
          !menu.isConnected &&
          menu.childElementCount &&
          menu.style.visibility === "visible"
        ) {
          editorOverlayHost(editor.view.dom).append(menu);
        }
      }
    });
    return () => {
      mounted.current = false;
      cancelAnimationFrame(frame);
    };
  }, [editor]);
  const state = useEditorState({
    editor: editor ?? null,
    selector: ({ editor: currentEditor }) => ({
      selectionKey: currentEditor
        ? [currentEditor.state.selection.from, currentEditor.state.selection.to].join("-")
        : "",
      isLink: currentEditor?.isActive("link") ?? false,
      isBold: currentEditor?.isActive("bold") ?? false,
      isItalic: currentEditor?.isActive("italic") ?? false,
      isStrike: currentEditor?.isActive("strike") ?? false,
      isCode: currentEditor?.isActive("code") ?? false,
      isParagraph: currentEditor?.isActive("paragraph") ?? false,
      isHeading1: currentEditor?.isActive("heading", { level: 1 }) ?? false,
      isHeading2: currentEditor?.isActive("heading", { level: 2 }) ?? false,
      isHeading3: currentEditor?.isActive("heading", { level: 3 }) ?? false,
      isBulletList: currentEditor?.isActive("bulletList") ?? false,
      isOrderedList: currentEditor?.isActive("orderedList") ?? false,
      isBlockquote: currentEditor?.isActive("blockquote") ?? false,
      isInTable: currentEditor?.isActive("table") ?? false,
      canIndent: currentEditor?.can().chain().focus().sinkListItem("listItem").run() ?? false,
      canOutdent: currentEditor?.can().chain().focus().liftListItem("listItem").run() ?? false,
      canAddColumnBefore: currentEditor?.can().chain().focus().addColumnBefore().run() ?? false,
      canAddColumnAfter: currentEditor?.can().chain().focus().addColumnAfter().run() ?? false,
      canDeleteColumn: currentEditor?.can().chain().focus().deleteColumn().run() ?? false,
      canAddRowBefore: currentEditor?.can().chain().focus().addRowBefore().run() ?? false,
      canAddRowAfter: currentEditor?.can().chain().focus().addRowAfter().run() ?? false,
      canDeleteRow: currentEditor?.can().chain().focus().deleteRow().run() ?? false,
      canDeleteTable: currentEditor?.can().chain().focus().deleteTable().run() ?? false,
    }),
  });

  if (!editor || !scrollTarget) {
    return null;
  }

  /** 工具栏跟随当前对话框的交互层，弹窗中的按钮也能接收鼠标和键盘事件。 */
  const menuContainer = (): HTMLElement => {
    if (editor.isDestroyed) return document.body;
    return editorOverlayHost(editor.view.dom);
  };

  return (
    <>
      <BubbleMenu
        ref={textMenu}
        hidden={linkOpen || undefined}
        editor={editor}
        data-format-menu-owner={editor.instanceId}
        appendTo={menuContainer}
        resizeDelay={0}
        shouldShow={({ state: currentState }) => {
          const { empty, $from } = currentState.selection;
          return (
            mounted.current &&
            !editor.isDestroyed &&
            editor.isEditable &&
            currentState.selection instanceof TextSelection &&
            !empty &&
            $from.parent.type.name !== "codeBlock"
          );
        }}
        options={{
          scrollTarget,
          placement: "top",
          offset: 10,
          flip: true,
          shift: { padding: 12 },
        }}
        className="dn-editor__bubble-menu"
      >
        <TextFormatMenu key={state?.selectionKey} editor={editor} state={state} />
      </BubbleMenu>

      <BubbleMenu
        ref={tableMenu}
        hidden={linkOpen || undefined}
        editor={editor}
        data-format-menu-owner={editor.instanceId}
        appendTo={menuContainer}
        resizeDelay={0}
        shouldShow={({ editor: currentEditor, state: { selection } }) =>
          mounted.current &&
          !currentEditor.isDestroyed &&
          currentEditor.isEditable &&
          currentEditor.isActive("table") &&
          !(selection instanceof TextSelection && !selection.empty)
        }
        getReferencedVirtualElement={() => {
          const { selection } = editor.state;
          const table = editor.view.nodeDOM(findTable(selection.$from)?.pos ?? selection.from);
          return table instanceof HTMLElement
            ? { contextElement: table, getBoundingClientRect: () => table.getBoundingClientRect() }
            : null;
        }}
        options={{
          scrollTarget,
          placement: "bottom-start",
          offset: 6,
          flip: true,
          shift: { padding: 12, crossAxis: true },
        }}
        className="dn-editor__bubble-menu dn-editor__table-menu"
      >
        <TableMenu editor={editor} state={state} />
      </BubbleMenu>
    </>
  );
};

export default FormatBubbleMenu;
