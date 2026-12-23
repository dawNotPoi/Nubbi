import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import {
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  Quote,
  Slash,
  SquareCode,
  Strikethrough,
  Table,
} from "lucide-react";
import type { ReactElement } from "react";
import Tool from "./Tool";

const HEADING_ICONS = [Pilcrow, Heading1, Heading2, Heading3];
const HEADING_LABELS = ["正文", "一级标题", "二级标题", "三级标题"];

/**
 * 读取编辑器实际格式，表格只接受行内操作，代码块中保留退出代码块的路径。
 * @param props 正在输入的编辑器及是否位于单元格中。
 * @returns 快捷命令、标题、行内与常用块操作。
 */
export default function FormatTools({
  editor,
  inTable,
}: {
  editor: Editor;
  inTable: boolean;
}): ReactElement {
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      heading: [1, 2, 3].find((level) => current.isActive("heading", { level })) ?? 0,
      bold: current.isActive("bold"),
      italic: current.isActive("italic"),
      strike: current.isActive("strike"),
      code: current.isActive("code"),
      bullet: current.isActive("bulletList"),
      ordered: current.isActive("orderedList"),
      quote: current.isActive("blockquote"),
      codeBlock: current.isActive("codeBlock"),
      text: current.state.selection.$from.parent.inlineContent,
    }),
  });
  const next = (state.heading + 1) % HEADING_LABELS.length;
  const inlineDisabled = state.codeBlock || !state.text;

  /** 按正文、一至三级标题顺序循环，不额外打开会夺取焦点的菜单。 */
  function cycleHeading(): void {
    if (next === 1 || next === 2 || next === 3) editor.commands.setHeading({ level: next });
    else editor.commands.setParagraph();
  }

  return (
    <>
      {!inTable && (
        <div role="group" aria-label="快捷命令与标题">
          <Tool
            icon={Slash}
            label="插入斜杠命令"
            disabled={inlineDisabled}
            onPress={() => editor.commands.insertContent("/")}
          />
          <Tool
            icon={HEADING_ICONS[state.heading]}
            label={`${HEADING_LABELS[state.heading]}，切换为${HEADING_LABELS[next]}`}
            active={state.heading > 0}
            disabled={inlineDisabled || state.bullet || state.ordered}
            onPress={cycleHeading}
          />
        </div>
      )}
      <div role="group" aria-label="文字格式">
        <Tool
          icon={Bold}
          label="加粗"
          active={state.bold}
          disabled={inlineDisabled || state.code}
          onPress={() => editor.commands.toggleBold()}
        />
        <Tool
          icon={Italic}
          label="斜体"
          active={state.italic}
          disabled={inlineDisabled || state.code}
          onPress={() => editor.commands.toggleItalic()}
        />
        <Tool
          icon={Strikethrough}
          label="删除线"
          active={state.strike}
          disabled={inlineDisabled || state.code}
          onPress={() => editor.commands.toggleStrike()}
        />
        <Tool
          icon={Code}
          label="行内代码"
          active={state.code}
          disabled={inlineDisabled}
          onPress={() => editor.commands.toggleCode()}
        />
      </div>
      {!inTable && (
        <div role="group" aria-label="常用区块">
          <Tool
            icon={List}
            label="无序列表"
            active={state.bullet}
            disabled={inlineDisabled}
            onPress={() => editor.commands.toggleBulletList()}
          />
          <Tool
            icon={ListOrdered}
            label="有序列表"
            active={state.ordered}
            disabled={inlineDisabled}
            onPress={() => editor.commands.toggleOrderedList()}
          />
          <Tool
            icon={Quote}
            label="引用"
            active={state.quote}
            disabled={inlineDisabled}
            onPress={() => editor.commands.toggleBlockquote()}
          />
          <Tool
            icon={SquareCode}
            label="代码块"
            active={state.codeBlock}
            disabled={!state.text}
            onPress={() => editor.commands.toggleCodeBlock()}
          />
          <Tool
            icon={Table}
            label="插入表格"
            disabled={inlineDisabled}
            onPress={() => editor.commands.insertTable({ rows: 3, cols: 3, withHeaderRow: true })}
          />
          <Tool
            icon={ImagePlus}
            label="插入图片"
            disabled={inlineDisabled}
            onPress={() => editor.commands.insertImagePlaceholder()}
          />
        </div>
      )}
    </>
  );
}
