import { imgToGitCloud } from "@/api/file";
import { TableKit } from "@tiptap/extension-table";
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
import { PasteMarkdownExtension } from "./paste-markdown";
import { EDITOR_PLACEHOLDER } from "../constants";

export function createExtensions() {
  return [
    StarterKit.configure({
      codeBlock: false,
      dropcursor: { width: 2, color: "var(--brand)", class: "dn-editor__drop-cursor" },
    }),
    Markdown,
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
    TableKit.configure({
      table: {
        allowTableNodeSelection: true,
        HTMLAttributes: {
          class: "dn-editor__table",
        },
        cellMinWidth: 120,
        lastColumnResizable: false,
        renderWrapper: true,
        resizable: true,
      },
      tableCell: {
        HTMLAttributes: {
          class: "dn-editor__table-cell",
        },
      },
      tableHeader: {
        HTMLAttributes: {
          class: "dn-editor__table-header",
        },
      },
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
      uploadHandler: async (file: File) => {
        const url = await imgToGitCloud(file);
        return url;
      },
    }),
    SlashCommandExtension,
    ListIndentExtension,
    SmartSelectAllExtension,
    PasteMarkdownExtension,
  ];
}
