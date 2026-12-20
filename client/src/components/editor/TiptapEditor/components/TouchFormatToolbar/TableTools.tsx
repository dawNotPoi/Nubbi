import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import {
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
  Minus,
  Trash2,
} from "lucide-react";
import type { ReactElement } from "react";
import Tool from "./Tool";

/**
 * 只在表格上下文检查行列命令，把删表与删行、删列分开。
 * @param props 选区位于表格内的编辑器。
 * @returns 可以横向浏览的行、列与整表操作。
 */
export default function TableTools({ editor }: { editor: Editor }): ReactElement {
  const can = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      beforeRow: current.can().addRowBefore(),
      afterRow: current.can().addRowAfter(),
      deleteRow: current.can().deleteRow(),
      beforeColumn: current.can().addColumnBefore(),
      afterColumn: current.can().addColumnAfter(),
      deleteColumn: current.can().deleteColumn(),
      deleteTable: current.can().deleteTable(),
    }),
  });
  return (
    <>
      <div role="group" aria-label="表格行操作">
        <span aria-hidden>行</span>
        <Tool
          icon={ArrowUpToLine}
          label="向上插入行"
          disabled={!can.beforeRow}
          onPress={() => editor.commands.addRowBefore()}
        />
        <Tool
          icon={ArrowDownToLine}
          label="向下插入行"
          disabled={!can.afterRow}
          onPress={() => editor.commands.addRowAfter()}
        />
        <Tool
          icon={Minus}
          label="删除当前行"
          disabled={!can.deleteRow}
          onPress={() => editor.commands.deleteRow()}
        />
      </div>
      <div role="group" aria-label="表格列操作">
        <span aria-hidden>列</span>
        <Tool
          icon={ArrowLeftToLine}
          label="向左插入列"
          disabled={!can.beforeColumn}
          onPress={() => editor.commands.addColumnBefore()}
        />
        <Tool
          icon={ArrowRightToLine}
          label="向右插入列"
          disabled={!can.afterColumn}
          onPress={() => editor.commands.addColumnAfter()}
        />
        <Tool
          icon={Minus}
          label="删除当前列"
          disabled={!can.deleteColumn}
          onPress={() => editor.commands.deleteColumn()}
        />
      </div>
      <div role="group" aria-label="整表操作">
        <Tool
          icon={Trash2}
          label="删除表格"
          danger
          disabled={!can.deleteTable}
          onPress={() => editor.commands.deleteTable()}
        />
      </div>
    </>
  );
}
