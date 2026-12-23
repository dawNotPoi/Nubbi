import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  KeyboardOff,
  Redo2,
  TableProperties,
  Type,
  Undo2,
} from "lucide-react";
import { type ReactElement, useState } from "react";
import { createPortal } from "react-dom";
import { editorOverlayHost } from "../../model/viewport";
import { adjacentBoundary, reorderTransaction, selectedBlock } from "../../touchReorder/blocks";
import FormatTools from "./FormatTools";
import TableTools from "./TableTools";
import Tool from "./Tool";
import { useToolbarViewport } from "./useToolbarViewport";
import "./style.css";

interface ToolbarProps {
  editor: Editor;
  armed: boolean;
  onToggleDrag: () => void;
}

/**
 * 在当前模态层内紧贴可见区底边，滚动工具组与固定收键盘入口相互独立。
 * @param props 当前聚焦实例、块拖动预选状态与切换入口。
 * @returns 仅在触控编辑时存在的上下文工具栏。
 */
export default function TouchFormatToolbar({
  editor,
  armed,
  onToggleDrag,
}: ToolbarProps): ReactElement {
  const toolbar = useToolbarViewport(editor);
  const [formatInTable, setFormatInTable] = useState(false);
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const block = selectedBlock(current.state);
      return {
        undo: current.can().undo(),
        redo: current.can().redo(),
        up: adjacentBoundary(block, -1) !== null,
        down: adjacentBoundary(block, 1) !== null,
        inTable: current.isActive("table"),
      };
    },
  });
  if (!state.inTable && formatInTable) setFormatInTable(false);
  const tableTools = state.inTable && !formatInTable;

  /**
   * 按下时重新读取选区，避免工具栏状态与同一帧的键盘输入产生偏差。
   * @param direction 移动到前一个或后一个同级位置。
   * @returns 无返回值。
   */
  function moveBlock(direction: -1 | 1): void {
    if (!editor.isEditable || editor.view.composing) return;
    const block = selectedBlock(editor.state);
    const boundary = adjacentBoundary(block, direction);
    if (!block || boundary === null) return;
    const tr = reorderTransaction(editor.state, block, boundary);
    if (tr) editor.view.dispatch(tr.scrollIntoView());
  }

  return createPortal(
    <div className="dn-editor__toolbar-anchor">
      <div
        ref={toolbar}
        className="dn-editor__touch-toolbar"
        role="toolbar"
        aria-label="正文格式"
        data-format-menu-owner={editor.instanceId}
        onPointerDown={(event) => event.preventDefault()}
        onMouseDown={(event) => event.preventDefault()}
      >
        <div className="dn-editor__tool-scroll" key={tableTools ? "table" : "format"}>
          <div role="group" aria-label="历史记录">
            <Tool
              icon={Undo2}
              label="撤销"
              disabled={!state.undo}
              onPress={() => editor.commands.undo()}
            />
            <Tool
              icon={Redo2}
              label="重做"
              disabled={!state.redo}
              onPress={() => editor.commands.redo()}
            />
          </div>
          {state.inTable && (
            <div role="group" aria-label="切换工具">
              <Tool
                icon={tableTools ? Type : TableProperties}
                label={tableTools ? "显示文字格式" : "显示表格操作"}
                onPress={() => setFormatInTable(!formatInTable)}
              />
            </div>
          )}
          {tableTools ? (
            <TableTools editor={editor} />
          ) : (
            <FormatTools editor={editor} inTable={state.inTable} />
          )}
          <div role="group" aria-label="区块排序">
            <Tool
              icon={GripVertical}
              label={armed ? "取消拖动" : "拖动当前块"}
              active={armed}
              disabled={!state.up && !state.down}
              arm
              onPress={onToggleDrag}
            />
            <Tool
              icon={ArrowUp}
              label="上移块"
              disabled={!state.up}
              onPress={() => moveBlock(-1)}
            />
            <Tool
              icon={ArrowDown}
              label="下移块"
              disabled={!state.down}
              onPress={() => moveBlock(1)}
            />
          </div>
        </div>
        <div className="dn-editor__dismiss-keyboard">
          <Tool icon={KeyboardOff} label="收起键盘" onPress={() => editor.commands.blur()} />
        </div>
        {armed && (
          <div role="status" className="dn-editor__drag-prompt">
            按住高亮区块拖动
          </div>
        )}
      </div>
    </div>,
    editorOverlayHost(editor.view.dom),
  );
}
