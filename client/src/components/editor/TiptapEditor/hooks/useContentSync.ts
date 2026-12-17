import type { Editor } from "@tiptap/core";
import { type MutableRefObject, useEffect } from "react";
import { EMPTY_DOC } from "../constants";

/**
 * 在本地允许时同步外部 Markdown，避免把同步再次当作用户输入。
 * @param editor 当前编辑器，初始化期间可为空。
 * @param externalValue 宿主传入的新正文。
 * @param contentRef 最近一次编辑内容，用于跳过重复写入。
 * @param canApplyExternalContent 当前草稿是否允许外部覆盖。
 * @returns 无返回值。
 */
export function useContentSync(
  editor: Editor | null,
  externalValue: string | undefined,
  contentRef: MutableRefObject<string>,
  canApplyExternalContent = true,
): void {
  useEffect(() => {
    if (!editor || !canApplyExternalContent) return;
    const nextValue = externalValue ?? "";
    if (contentRef.current === nextValue) return;

    contentRef.current = nextValue;
    const nextContent = nextValue.trim()
      ? { content: nextValue, contentType: "markdown" as const }
      : { content: EMPTY_DOC, contentType: "json" as const };

    editor
      .chain()
      .setMeta("addToHistory", false)
      .setContent(nextContent.content, {
        contentType: nextContent.contentType,
        emitUpdate: false,
      })
      .run();
  }, [canApplyExternalContent, externalValue, editor, contentRef]);
}
