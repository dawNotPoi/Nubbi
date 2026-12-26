import type { Extensions } from "@tiptap/core";
import type { EditorServices } from "../types";
import { BlockReorderHistory } from "../touchReorder/history";
import { TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { MarkdownTable } from "./table/markdownTable";
import { Mathematics } from "@tiptap/extension-mathematics";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import { CodeBlock } from "./codeBlock";
import EditorImage from "./image";
import { ListIndentExtension } from "./listIndent";
import { SuggestionsExtension } from "./suggestions";
import { SmartSelectAllExtension } from "./smartSelectAll";
import { BlockMarqueeExtension } from "./blockMarquee/selection";
import { PasteMarkdownExtension } from "./pasteMarkdown";
import { EDITOR_PLACEHOLDER } from "../constants";
import { LegacyBlockMath, LegacyInlineMath } from "./mathematics/legacyMath";

/**
 * 为本次编辑器实例组装文档节点、格式和交互插件。
 * @param initialServices 首次挂载时可用的宿主能力。
 * @returns 固定的扩展集合与更新宿主回调的入口。
 */
export function createExtensions(initialServices: EditorServices): {
  extensions: Extensions;
  updateServices: (next: EditorServices) => void;
} {
  let services = initialServices;
  const extensions = [
    StarterKit.configure({
      codeBlock: false,
      link: {
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
          HTMLAttributes: {
            class: "dn-editor__link",
            rel: "noopener noreferrer nofollow",
            target: "_blank",
          },
      },
      dropcursor: { width: 2, color: "var(--brand, #1570ef)", class: "dn-editor__drop-cursor" },
    }),
    Markdown,
    LegacyBlockMath,
    LegacyInlineMath,
    Mathematics.configure({
      katexOptions: {
        strict: false,
        throwOnError: false,
      },
    }),
    CodeBlock,
    MarkdownTable.configure({
      allowTableNodeSelection: true,
      HTMLAttributes: { class: "dn-editor__table" },
      cellMinWidth: 120,
      renderWrapper: true,
    }),
    TableRow,
    TableCell.extend({ content: "paragraph+" }).configure({
      HTMLAttributes: { class: "dn-editor__table-cell" },
    }),
    TableHeader.extend({ content: "paragraph+" }).configure({
      HTMLAttributes: { class: "dn-editor__table-header" },
    }),
    Placeholder.configure({
      placeholder: ({ node }) => {
        if (node.type.name === "codeBlock") {
          return "";
        }
        return EDITOR_PLACEHOLDER;
      },
    }),
    EditorImage.configure({ getServices: () => services }),
    SuggestionsExtension.configure({ getServices: () => services }),
    ListIndentExtension,
    SmartSelectAllExtension,
    BlockMarqueeExtension,
    BlockReorderHistory,
    PasteMarkdownExtension,
  ];
  return {
    extensions,
    /** 仅在宿主提交新属性后替换引用，避免渲染期间污染已挂载的编辑器。 */
    updateServices(next) {
      services = next;
    },
  };
}
