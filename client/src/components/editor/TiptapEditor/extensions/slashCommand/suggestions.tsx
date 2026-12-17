import type { Editor, Range } from "@tiptap/core";
import {
  Code2,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Minus,
  PictureInPictureIcon,
  Pilcrow,
  Quote,
  Table,
} from "lucide-react";
import type { ReactNode } from "react";

/** 一项编辑命令的显示信息、匹配文本和执行动作。 */
export interface SuggestionItem {
  title: string;
  description?: string;
  icon?: ReactNode;
  command: (props: { editor: Editor; range: Range }) => void;
}

const allItems: SuggestionItem[] = [
  {
    title: "Heading 1",
    description: "Large section heading",
    icon: <Heading1 size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHeading({ level: 1 }).run();
    },
  },
  {
    title: "Heading 2",
    description: "Medium section heading",
    icon: <Heading2 size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHeading({ level: 2 }).run();
    },
  },
  {
    title: "Heading 3",
    description: "Small section heading",
    icon: <Heading3 size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHeading({ level: 3 }).run();
    },
  },
  {
    title: "Bullet List",
    description: "Create a bulleted list item",
    icon: <List size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleBulletList().run();
    },
  },
  {
    title: "Numbered List",
    description: "Create an ordered list item",
    icon: <ListOrdered size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleOrderedList().run();
    },
  },
  {
    title: "Quote",
    description: "Create a quote block",
    icon: <Quote size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleBlockquote().run();
    },
  },
  {
    title: "Divider",
    description: "Insert a horizontal rule",
    icon: <Minus size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHorizontalRule().run();
    },
  },
  {
    title: "Table",
    description: "Insert a 3 x 3 table",
    icon: <Table size={18} />,
    command: ({ editor, range }) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .setParagraph()
        .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
        .run();
    },
  },
  {
    title: "Inline Code",
    description: "Turn following text into inline code",
    icon: <Code2 size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setCode().run();
    },
  },
  {
    title: "Code Block",
    description: "Insert a fenced code block",
    icon: "</>",
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setCodeBlock().run();
    },
  },
  {
    title: "code-mermaid",
    description: "Insert a Mermaid code block with preview",
    icon: "</>",
    command: ({ editor, range }) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertContent({
          type: "codeBlock",
          attrs: {
            language: "mermaid",
          },
          content: [
            {
              type: "text",
              text: "graph TD\n  A[Start] --> B[Next]",
            },
          ],
        })
        .run();
    },
  },
  {
    title: "Paragraph",
    description: "Switch back to normal text",
    icon: <Pilcrow size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setParagraph().run();
    },
  },
  {
    title: "Insert Image",
    description: "Upload or insert an image block",
    icon: <PictureInPictureIcon size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).insertImagePlaceholder().run();
    },
  },
];

/**
 * 按标题和关键词过滤斜杠命令，忽略前导斜杠与大小写。
 * @param options 当前光标处的命令查询文本。
 * @returns 匹配的候选操作，输入为空时返回全部。
 */
export const getSuggestions = ({ query }: { query?: string | null }): SuggestionItem[] => {
  const normalizedQuery = (query ?? "").replace(/^\//, "").toLowerCase().trim();
  return allItems.filter((item) =>
    normalizedQuery.length === 0
      ? true
      : item.title.toLowerCase().includes(normalizedQuery) ||
        item.description?.toLowerCase().includes(normalizedQuery),
  );
};
