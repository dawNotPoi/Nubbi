import { EditorContent, useEditor } from "@tiptap/react";
import clsx from "clsx";
import "katex/dist/katex.min.css";
import { BlockDragHandle } from "./components/BlockDragHandle";
import { type ReactElement, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { EMPTY_DOC } from "./constants";
import { createExtensions } from "./extensions";
import ImageViewProvider from "./extensions/image/components/ImageViewProvider";
import { bindBlockMarquee } from "./extensions/blockMarquee/gesture";
import FormatBubbleMenu from "./components/FormatBubbleMenu";
import EditorLink from "./components/EditorLink";
import TouchBlockReorder from "./components/TouchBlockReorder";
import { useContentSync } from "./hooks/useContentSync";
import { useEditorInteractionMode } from "./hooks/useEditorInteractionMode";
import { EditorModeContext } from "./editorModeContext";
import "./style.css";
import "./extensions/table/style.css";
import "./extensions/image/style.css";
import type { TiptapEditorProps } from "./types";

/** 使用者只需要编辑器入口即可声明回调与控件类型。 */
export type {
  EditorComponents,
  EditorImagePanelProps,
  EditorLanguageSelectProps,
  EditorNotification,
  EditorServices,
  TiptapEditorProps,
  TiptapEditorVariant,
} from "./types";
export type { InteractionMode, EditorMode } from "./model/interactionMode";

const EDITOR_PROPS = {
  attributes: {
    autocapitalize: "off",
    autocorrect: "off",
    class: "dn-editor__content",
    spellcheck: "false",
  },
};

/**
 * 将 Markdown、编辑器扩展和草稿同步组合成可复用的正文编辑区。
 * @param props 初始正文、外部同步条件与编辑事件。
 * @returns 正文编辑器及其上下文操作。
 */
export default function TiptapEditor({
  defaultValue,
  serverValue,
  canApplyExternalContent = true,
  className,
  onChange,
  variant = "editor",
  onEditorReady,
  interactionMode = "auto",
  editable = true,
  articles,
  onNotify,
  onUploadImage,
  imageUploadTypes,
  components,
}: TiptapEditorProps): ReactElement {
  const externalValue = serverValue ?? defaultValue ?? "";
  const mode = useEditorInteractionMode(interactionMode);
  const [linkOpen, setLinkOpen] = useState(false);
  const context = useMemo(
    () => ({ mode, editable, articles, onNotify, onUploadImage, imageUploadTypes, components }),
    [mode, editable, articles, onNotify, onUploadImage, imageUploadTypes, components],
  );
  const [configuration] = useState(() => createExtensions(context));
  useLayoutEffect(() => {
    configuration.updateServices(context);
  }, [configuration, context]);

  const [initialContent] = useState(() => {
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
  });

  const contentRef = useRef(externalValue);

  const editor = useEditor({
    extensions: configuration.extensions,
    editable,
    editorProps: EDITOR_PROPS,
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

  useLayoutEffect(() => {
    if (!editor || editor.isDestroyed || editor.isEditable === editable) return;
    editor.setEditable(editable, false);
  }, [editor, editable]);

  useEffect(() => {
    if (editable && mode === "desktop" && editor && !editor.isDestroyed) {
      return bindBlockMarquee(editor.view);
    }
  }, [editor, editable, mode]);

  useEffect(() => {
    if (editor) onEditorReady?.(editor);
  }, [editor, onEditorReady]);

  return (
    <EditorModeContext.Provider value={context}>
      <div
        className={clsx("dn-editor", variant === "draft" && "dn-editor--draft", className)}
        data-editor-mode={mode}
      >
        {editor && editable && mode === "desktop" && <BlockDragHandle editor={editor} />}
        <ImageViewProvider>
          <EditorContent
            className={variant === "draft" ? "flex flex-auto flex-col" : undefined}
            editor={editor}
          />
        </ImageViewProvider>
        {editor && (
          <EditorLink key={`${mode}-${editable}`} editor={editor} onOpenChange={setLinkOpen} />
        )}
        {editor && editable && mode === "desktop" && (
          <FormatBubbleMenu editor={editor} linkOpen={linkOpen} />
        )}
        {editor && editable && mode === "touch" && <TouchBlockReorder editor={editor} />}
      </div>
    </EditorModeContext.Provider>
  );
}
