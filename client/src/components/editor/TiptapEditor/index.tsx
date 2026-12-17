import { EditorContent, useEditor } from "@tiptap/react";
import clsx from "clsx";
import "katex/dist/katex.min.css";
import { BlockDragHandle } from "./components/BlockDragHandle";
import { type ReactElement, useEffect, useMemo, useRef } from "react";
import { EMPTY_DOC } from "./constants";
import { createExtensions } from "./extensions";
import ImageViewProvider from "./extensions/image/components/ImageViewProvider";
import { bindBlockMarquee } from "./extensions/blockMarquee/gesture";
import FormatBubbleMenu from "./components/FormatBubbleMenu";
import { useContentSync } from "./hooks/useContentSync";
import "./style.css";
import "./extensions/table/style.css";
import type { TiptapEditorProps } from "./types";

/**
 * 将 Markdown、编辑器扩展和草稿同步组合成可复用的正文编辑区。
 * @param props 初始正文、外部同步条件与编辑事件。
 * @returns 正文编辑器及其上下文操作。
 */
const TiptapEditor = ({
  defaultValue,
  serverValue,
  canApplyExternalContent = true,
  className,
  onChange,
  variant = "editor",
  onEditorReady,
}: TiptapEditorProps): ReactElement => {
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
    // 在用户第一次选中图片前让末尾段落插件完成初始化，避免聚焦时改变选区所属文档。
    onCreate: ({ editor: currentEditor }) => {
      const { state, view } = currentEditor;
      view.dispatch(state.tr.setMeta("addToHistory", false).setMeta("preventUpdate", true));
    },
    onUpdate: ({ editor: currentEditor }) => {
      const markdown = currentEditor.getMarkdown();
      contentRef.current = markdown;
      onChange?.(markdown);
    },
    content: initialContent.content,
    contentType: initialContent.contentType,
  });

  useContentSync(editor, externalValue, contentRef, canApplyExternalContent);

  useEffect(() => {
    if (editor && !editor.isDestroyed) return bindBlockMarquee(editor.view);
  }, [editor]);

  useEffect(() => {
    if (editor) onEditorReady?.(editor);
  }, [editor, onEditorReady]);

  return (
    <div
      className={clsx("dn-editor size-full", variant === "draft" && "dn-editor--draft", className)}
    >
      {editor && <BlockDragHandle editor={editor} />}
      <ImageViewProvider>
        <EditorContent
          className={variant === "draft" ? "flex flex-auto flex-col" : undefined}
          editor={editor}
        />
      </ImageViewProvider>
      <FormatBubbleMenu editor={editor} />
    </div>
  );
};

export default TiptapEditor;
