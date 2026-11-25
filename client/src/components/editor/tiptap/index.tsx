import { EditorContent, useEditor } from "@tiptap/react";
import clsx from "clsx";
import "katex/dist/katex.min.css";
import { BlockDragHandle } from "./BlockDragHandle";
import { useEffect, useMemo, useRef } from "react";
import { EMPTY_DOC } from "./constants";
import { createExtensions } from "./extensions";
import { normalizeMathMarkdown } from "./extensions/mathematics/normalizeMathMarkdown";
import FormatBubbleMenu from "./FormatBubbleMenu";
import { useContentSync } from "./hooks/useContentSync";
import "./index.css";
import type { TiptapEditorProps } from "./types";

const TiptapEditor = ({
  defaultValue,
  serverValue,
  canApplyExternalContent = true,
  className,
  onChange,
  editable = true,
  variant = "editor",
  onEditorReady,
}: TiptapEditorProps) => {
  const externalValue = serverValue ?? defaultValue;
  const normalizedExternalValue = useMemo(
    () => normalizeMathMarkdown(externalValue ?? ""),
    [externalValue],
  );
  const extensions = useMemo(() => createExtensions(), []);

  const initialContent = useMemo(() => {
    const content = normalizedExternalValue.trim();
    if (content.length === 0) {
      return {
        content: EMPTY_DOC,
        contentType: "json" as const,
      };
    }

    return {
      content: normalizedExternalValue,
      contentType: "markdown" as const,
    };
  }, [normalizedExternalValue]);

  const contentRef = useRef(normalizedExternalValue);

  const editor = useEditor({
    extensions,
    editable,
    editorProps: {
      attributes: {
        autocapitalize: "off",
        autocorrect: "off",
        class: "dn-editor__content",
        spellcheck: "false",
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      const markdown = currentEditor.getMarkdown();
      contentRef.current = markdown;
      onChange?.(markdown);
    },
    content: initialContent.content,
    contentType: initialContent.contentType,
  });

  useContentSync(
    editor,
    normalizedExternalValue,
    contentRef,
    canApplyExternalContent,
  );

  useEffect(() => {
    editor?.setEditable(editable);
  }, [editable, editor]);

  useEffect(() => {
    if (editor) onEditorReady?.(editor);
  }, [editor, onEditorReady]);

  return (
    <div
      className={clsx(
        "dn-editor size-full",
        variant === "preview" && "dn-editor--preview",
        variant === "draft" && "dn-editor--draft",
        className,
      )}
    >
      {editable && editor && <BlockDragHandle editor={editor} />}
      <EditorContent className={variant === "draft" ? "flex flex-auto flex-col" : undefined} editor={editor} />
      {editable && <FormatBubbleMenu editor={editor} />}
    </div>
  );
};

export default TiptapEditor;
