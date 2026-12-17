import type { CodeBlockOptions } from "./types";
import BaseCodeBlock from "@tiptap/extension-code-block";
import { ReactNodeViewRenderer } from "@tiptap/react";
import CodeBlockComponent from "./CodeBlockComponent";
import { highlightRange } from "./highlight";
import { normalizeCodeBlockLanguage } from "./languages";

/** 使用 Markdown 分词结果构建代码块，源码、编辑视图与着色装饰各自独立。 */
export const CodeBlock = BaseCodeBlock.extend<CodeBlockOptions>({
  selectable: true,
  draggable: true,
  parseMarkdown: (token, helpers) =>
    helpers.createNode(
      "codeBlock",
      { language: token.lang || null },
      token.text ? [helpers.createTextNode(token.text)] : [],
    ),
  /** 首次加载时高亮整篇文档，后续只为变动范围生成装饰。 */
  addDecorations() {
    return {
      update: "changedRanges",
      create: ({ state }) => highlightRange(state.doc, 0, state.doc.content.size),
      createInRange: ({ state, from, to }) => highlightRange(state.doc, from, to),
    };
  },
  renderMarkdown: (node) => {
    const language = normalizeCodeBlockLanguage(node.attrs?.language);
    const content = node.content?.map((child) => child.text ?? "").join("") ?? "";
    const infoString = language === "plaintext" ? "" : language;
    let longestBacktickRun = 2;
    for (const match of content.matchAll(/`+/g)) {
      longestBacktickRun = Math.max(longestBacktickRun, match[0].length);
    }
    const fence = "`".repeat(longestBacktickRun + 1);

    return `${fence}${infoString}\n${content}\n${fence}`;
  },
  /** 将代码块交给带语言选择和预览的节点视图。 */
  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockComponent);
  },
}).configure({
  enableTabIndentation: true,
});
