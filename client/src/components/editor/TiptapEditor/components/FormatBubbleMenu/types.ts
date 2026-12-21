import type { Editor } from "@tiptap/core";

/** 选区变化时供正文格式菜单判断按钮激活和可用状态的快照。 */
export interface FormatBubbleMenuState {
  canAddColumnAfter: boolean;
  canAddColumnBefore: boolean;
  canAddRowAfter: boolean;
  canAddRowBefore: boolean;
  canDeleteColumn: boolean;
  canDeleteRow: boolean;
  canDeleteTable: boolean;
  canIndent: boolean;
  canOutdent: boolean;
  isBlockquote: boolean;
  isBold: boolean;
  isLink: boolean;
  isBulletList: boolean;
  isCode: boolean;
  isHeading1: boolean;
  isHeading2: boolean;
  isHeading3: boolean;
  isInTable: boolean;
  isItalic: boolean;
  isOrderedList: boolean;
  isParagraph: boolean;
  isStrike: boolean;
}

/** 格式菜单共享的编辑器实例与当前选区状态。 */
export interface EditorMenuProps {
  editor: Editor;
  state: FormatBubbleMenuState | null;
}
