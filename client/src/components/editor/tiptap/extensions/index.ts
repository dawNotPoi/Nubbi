import { imgToGitCloud } from "@/api/file";
import { TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { MarkdownTable } from "./table/markdownTable";
import { Mathematics } from "@tiptap/extension-mathematics";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";
import { toast } from "@/components/ui/toast";
import { CodeBlock } from "./code-block";
import image from "./image";
import { ListIndentExtension } from "./list-indent";
import { SlashCommandExtension } from "./slash-command";
import { SmartSelectAllExtension } from "./smart-select-all";
import { BlockMarqueeExtension } from "./block-marquee/selection";
import { PasteMarkdownExtension } from "./paste-markdown";
import { EDITOR_PLACEHOLDER } from "../constants";
import { LegacyBlockMath, LegacyInlineMath } from "./mathematics/legacyMath";

export function createExtensions() {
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
    image.configure({
      uploadHandler: imgToGitCloud,
    }),
    SlashCommandExtension,
    ListIndentExtension,
    SmartSelectAllExtension,
    BlockMarqueeExtension,
    PasteMarkdownExtension,
  ];
}
