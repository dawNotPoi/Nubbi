import type { Extensions } from "@tiptap/core";
import { uploadImage } from "@/api/fileAccess";
import { TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { MarkdownTable } from "./table/markdownTable";
import { Mathematics } from "@tiptap/extension-mathematics";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import { toast } from "@/components/ui/toast";
import { CodeBlock } from "./codeBlock";
import EditorImage from "./image";
import { ListIndentExtension } from "./listIndent";
import { SlashCommandExtension } from "./slashCommand";
import { SmartSelectAllExtension } from "./smartSelectAll";
import { BlockMarqueeExtension } from "./blockMarquee/selection";
import { PasteMarkdownExtension } from "./pasteMarkdown";
import { EDITOR_PLACEHOLDER } from "../constants";
import { LegacyBlockMath, LegacyInlineMath } from "./mathematics/legacyMath";

/**
 * 为本次编辑器实例组装文档节点、格式和交互插件。
 * @returns 按注册顺序排列的扩展。
 */
export function createExtensions(): Extensions {
  return [
    StarterKit.configure({
      codeBlock: false,
      dropcursor: { width: 2, color: "var(--brand)", class: "dn-editor__drop-cursor" },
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
    CodeBlock.configure({
      onCopy: () => {
        toast.success("复制成功");
      },
    }),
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
    EditorImage.configure({
      uploadHandler: uploadImage,
    }),
    SlashCommandExtension,
    ListIndentExtension,
    SmartSelectAllExtension,
    BlockMarqueeExtension,
    PasteMarkdownExtension,
  ];
}
