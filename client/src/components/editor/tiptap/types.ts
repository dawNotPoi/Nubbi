import type { Editor } from "@tiptap/react";

export type TiptapEditorVariant = "editor" | "draft";

export interface TiptapEditorProps {
  defaultValue?: string;
  serverValue?: string;
  canApplyExternalContent?: boolean;
  className?: string;
  onChange?: (markdown: string) => void;
  variant?: TiptapEditorVariant;
  onEditorReady?: (editor: Editor) => void;
}
