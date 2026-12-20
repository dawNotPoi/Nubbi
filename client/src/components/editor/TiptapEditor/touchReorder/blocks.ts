import { closeHistory } from "@tiptap/pm/history";
import { Fragment, type Node, type ResolvedPos } from "@tiptap/pm/model";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import { StepMap } from "@tiptap/pm/transform";
import { BLOCK_REORDER } from "./history";

/** 指向一次手势起始文档中的完整块，位置只在这份不可变文档上有效。 */
export interface ReorderBlock {
  $start: ResolvedPos;
  node: Node;
  index: number;
}

/**
 * 列表项可带着嵌套内容独立移动，其他位置统一提升至文档直属块。
 * @param doc 手势开始或按钮按下时的正文。
 * @param pos 块内位置或选中节点前的边界。
 * @returns 不会拆开表格、引用和列表的最小排序单位。
 */
export function blockAt(doc: Node, pos: number): ReorderBlock | null {
  if (pos < 0 || pos >= doc.content.size) return null;
  const $pos = doc.resolve(pos);
  let from = $pos.depth ? $pos.before(1) : pos;
  if (!$pos.parent.inlineContent && $pos.nodeAfter?.type.name === "listItem") {
    from = pos;
  } else {
    for (let depth = $pos.depth; depth > 0; depth--) {
      if ($pos.node(depth).type.name === "listItem") {
        from = $pos.before(depth);
        break;
      }
    }
  }
  const $start = doc.resolve(from);
  const node = $start.nodeAfter;
  if (!node?.isBlock || ($start.depth > 0 && node.type.name !== "listItem")) return null;
  return { $start, node, index: $start.index() };
}

/**
 * 选区跨越多个排序单位时不推测要移动哪一块。
 * @param state 当前编辑状态。
 * @returns 包含整个选区的块，跨块选择时为空。
 */
export function selectedBlock(state: EditorState): ReorderBlock | null {
  const { from, to } = state.selection;
  const block = blockAt(state.doc, from);
  return block && to <= block.$start.pos + block.node.nodeSize ? block : null;
}

/**
 * 将单步方向转换为删除原节点之前的同级插入边界。
 * @param block 当前选区所在的块。
 * @param direction 上移一项或下移一项。
 * @returns 有效边界，已经到达首尾时为空。
 */
export function adjacentBoundary(block: ReorderBlock | null, direction: -1 | 1): number | null {
  if (!block) return null;
  const next = block.index + direction;
  if (next < 0 || next >= block.$start.parent.childCount) return null;
  return direction < 0 ? next : next + 1;
}

/**
 * 在原父节点的合法边界内移动完整节点。两步共用一次派发，保留节点属性、标记和撤销分组。
 * @param state 落下时的最新状态，文档发生过变化则拒绝这次手势。
 * @param block 起拖时锁定的块。
 * @param boundary 插入点之前原有的兄弟节点数量。
 * @returns 尚未派发的重排事务，原位、过期或不合法时为空。
 */
export function reorderTransaction(
  state: EditorState,
  block: ReorderBlock,
  boundary: number,
): Transaction | null {
  const { node, index, $start } = block;
  const { parent, pos: from } = $start;
  if (
    state.doc !== $start.doc ||
    !Number.isInteger(boundary) ||
    boundary < 0 ||
    boundary > parent.childCount ||
    boundary === index ||
    boundary === index + 1 ||
    !parent.canReplace(index, index + 1) ||
    !parent.canReplace(boundary, boundary, Fragment.from(node))
  )
    return null;

  const to = from + node.nodeSize;
  const destination = $start.posAtIndex(boundary);
  const tr = closeHistory(state.tr).setMeta(BLOCK_REORDER, true).delete(from, to);
  const insertAt = tr.mapping.map(destination);
  tr.insert(insertAt, node);
  if (tr.doc.eq(state.doc)) return null;

  // 默认映射会把已删除区间内的光标压到原位，改用相对块起点的偏移保留方向与选区类型。
  const { selection, storedMarks } = state;
  if (selection.from >= from && selection.to <= to) {
    tr.setSelection(selection.map(tr.doc, StepMap.offset(insertAt - from)));
    if (storedMarks) tr.setStoredMarks(storedMarks);
  }
  return tr;
}
