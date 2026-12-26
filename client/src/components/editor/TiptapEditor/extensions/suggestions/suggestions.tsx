import type { Editor, Range } from "@tiptap/core";
import {
  Code2,
  SquareCode,
  Workflow,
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
  id?: string;
  title: string;
  group: string;
  keywords: string;
  icon?: ReactNode;
  command: (props: { editor: Editor; range: Range }) => void;
}

const allItems: SuggestionItem[] = [
  {
    title: "正文",
    group: "基础文本",
    keywords: "paragraph text p 段落 普通文本",
    icon: <Pilcrow size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setParagraph().run();
    },
  },
  {
    title: "一级标题",
    group: "基础文本",
    keywords: "heading1 h1 标题一 大标题 章节",
    icon: <Heading1 size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHeading({ level: 1 }).run();
    },
  },
  {
    title: "二级标题",
    group: "基础文本",
    keywords: "heading2 h2 标题二 中标题 小节",
    icon: <Heading2 size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHeading({ level: 2 }).run();
    },
  },
  {
    title: "三级标题",
    group: "基础文本",
    keywords: "heading3 h3 标题三 小标题",
    icon: <Heading3 size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHeading({ level: 3 }).run();
    },
  },
  {
    title: "引用",
    group: "基础文本",
    keywords: "quote blockquote 引文 摘录",
    icon: <Quote size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleBlockquote().run();
    },
  },
  {
    title: "分割线",
    group: "基础文本",
    keywords: "divider hr rule 分隔线 水平线",
    icon: <Minus size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setHorizontalRule().run();
    },
  },
  {
    title: "无序列表",
    group: "列表",
    keywords: "bullet list ul 项目符号 圆点",
    icon: <List size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleBulletList().run();
    },
  },
  {
    title: "有序列表",
    group: "列表",
    keywords: "numbered ordered list ol 编号 数字",
    icon: <ListOrdered size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).toggleOrderedList().run();
    },
  },
  {
    title: "行内代码",
    group: "代码与图表",
    keywords: "inline code 行内 等宽",
    icon: <Code2 size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setCode().run();
    },
  },
  {
    title: "代码块",
    group: "代码与图表",
    keywords: "code block codeblock 代码片段 程序",
    icon: <SquareCode size={18} />,
    command: ({ editor, range }) => {
      editor.chain().focus().deleteRange(range).setCodeBlock().run();
    },
  },
  {
    title: "流程图",
    group: "代码与图表",
    keywords: "mermaid code-mermaid diagram 图表 时序图",
    icon: <Workflow size={18} />,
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
              text: "graph TD\n  A[开始] --> B[下一步]",
            },
          ],
        })
        .run();
    },
  },
  {
    title: "表格",
    group: "代码与图表",
    keywords: "table grid 三行三列 数据表",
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
    title: "插入图片",
    group: "媒体与公式",
    keywords: "insert image picture photo 上传 图像 照片 图片集",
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
        item.keywords.includes(normalizedQuery),
  );
};
