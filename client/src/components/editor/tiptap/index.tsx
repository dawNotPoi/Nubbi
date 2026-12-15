import { EditorContent, useEditor } from "@tiptap/react";
import clsx from "clsx";
import "katex/dist/katex.min.css";
import { BlockDragHandle } from "./BlockDragHandle";
import { useEffect, useMemo, useRef } from "react";
import { EMPTY_DOC } from "./constants";
import { createExtensions } from "./extensions";
import { ImageViewProvider } from "./extensions/image/ImageViewProvider";
import { bindBlockMarquee } from "./extensions/block-marquee/gesture";
import FormatBubbleMenu from "./FormatBubbleMenu";
import { useContentSync } from "./hooks/useContentSync";
import "./index.css";
import "./extensions/table/table.css";
import type { TiptapEditorProps } from "./types";

const TiptapEditor = ({
  defaultValue,
  serverValue,
  canApplyExternalContent = true,
  className,
  onChange,
  variant = "editor",
  onEditorReady,
}: TiptapEditorProps) => {
  const externalValue = serverValue ?? defaultValue ?? "";
  const extensions = useMemo(() => createExtensions(), []);

  const initialContent = useMemo(() => {
    const content = externalValue.trim();
    if (content.length === 0) {
      return {
        content: EMPTY_DOC,
        contentType: "json" as const,
      };
    }

    return {
      content: externalValue,
      contentType: "markdown" as const,
    };
  }, [externalValue]);

  const contentRef = useRef(externalValue);

  const editor = useEditor({
    extensions,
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
    externalValue,
    contentRef,
    canApplyExternalContent,
  );

  useEffect(() => {
    if (editor && !editor.isDestroyed) return bindBlockMarquee(editor.view);
  }, [editor]);

  useEffect(() => {
    if (editor) onEditorReady?.(editor);
  }, [editor, onEditorReady]);

  return (
    <div
      className={clsx(
        "dn-editor size-full",
        variant === "draft" && "dn-editor--draft",
        className,
      )}
    >
      {editor && <BlockDragHandle editor={editor} />}
      <ImageViewProvider>
        <EditorContent className={variant === "draft" ? "flex flex-auto flex-col" : undefined} editor={editor} />
      </ImageViewProvider>
      <FormatBubbleMenu editor={editor} />
    </div>
  );
};

export default TiptapEditor;
