import type { ReactElement } from "react";
import {
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
  Minus,
  Trash2,
} from "lucide-react";
import MenuButton from "./MenuButton";
import type { EditorMenuProps } from "./types";

/**
 * 按行、列分组操作，整表删除单独放在末端。
 * @param props 编辑器与表格选区状态。
 * @returns 当前表格的操作菜单。
 */
const TableMenu = ({ editor, state }: EditorMenuProps): ReactElement => (
  <div className="flex items-center divide-x divide-border-row">
    <div role="group" aria-label="表格行操作" className="flex items-center gap-0.5 pe-1.5">
      <span aria-hidden="true" className="px-1 text-xs text-text-muted">
        行
      </span>
      <MenuButton
        label="向上插入行"
        disabled={!state?.canAddRowBefore}
        onClick={() => editor.chain().focus().addRowBefore().run()}
      >
        <ArrowUpToLine size={16} />
      </MenuButton>
      <MenuButton
        label="向下插入行"
        disabled={!state?.canAddRowAfter}
        onClick={() => editor.chain().focus().addRowAfter().run()}
      >
        <ArrowDownToLine size={16} />
      </MenuButton>
      <MenuButton
        label="删除当前行"
        disabled={!state?.canDeleteRow}
        onClick={() => editor.chain().focus().deleteRow().run()}
      >
        <Minus size={16} />
      </MenuButton>
    </div>
    <div role="group" aria-label="表格列操作" className="flex items-center gap-0.5 px-1.5">
      <span aria-hidden="true" className="px-1 text-xs text-text-muted">
        列
      </span>
      <MenuButton
        label="向左插入列"
        disabled={!state?.canAddColumnBefore}
        onClick={() => editor.chain().focus().addColumnBefore().run()}
      >
        <ArrowLeftToLine size={16} />
      </MenuButton>
      <MenuButton
        label="向右插入列"
        disabled={!state?.canAddColumnAfter}
        onClick={() => editor.chain().focus().addColumnAfter().run()}
      >
        <ArrowRightToLine size={16} />
      </MenuButton>
      <MenuButton
        label="删除当前列"
        disabled={!state?.canDeleteColumn}
        onClick={() => editor.chain().focus().deleteColumn().run()}
      >
        <Minus size={16} />
      </MenuButton>
    </div>
    <div className="dn-editor__delete-table ps-1.5">
      <MenuButton
        label="删除表格"
        disabled={!state?.canDeleteTable}
        onClick={() => editor.chain().focus().deleteTable().run()}
      >
        <Trash2 size={16} />
      </MenuButton>
    </div>
  </div>
);

export default TableMenu;
