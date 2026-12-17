import type { Editor } from "@tiptap/react";

/** 编辑器在不同宿主中的显示方式。 */
export type TiptapEditorVariant = "editor" | "draft";

/** 编辑器接收的正文、同步条件及编辑事件。 */
export interface TiptapEditorProps {
  defaultValue?: string;
  serverValue?: string;
  canApplyExternalContent?: boolean;
  className?: string;
  onChange?: (markdown: string) => void;
  variant?: TiptapEditorVariant;
  onEditorReady?: (editor: Editor) => void;
}
