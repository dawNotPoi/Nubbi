import { Extension } from "@tiptap/core";
import type { Node, ResolvedPos } from "@tiptap/pm/model";
import { AllSelection, NodeSelection, Plugin, Selection, TextSelection } from "@tiptap/pm/state";
import type { Mappable } from "@tiptap/pm/transform";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

/**
 * 退出选块时优先寻找可输入的位置，允许光标越过相邻图片。
 * @param position 原选区边界或点击位置。
 * @returns 附近的折叠文字选区，文档无文字位置时沿用编辑器的回退选区。
 */
export function cursorNear(position: ResolvedPos): Selection {
  return TextSelection.between(position, position);
}

/** 连续的完整区块范围，复制和替换通过编辑器的文档位置执行。 */
export class BlockRangeSelection extends Selection {
  visible = false;

  /** 比较两端位置，避免重复发布相同选区。 */
  eq(other: Selection): boolean {
    return other instanceof BlockRangeSelection && this.from === other.from && this.to === other.to;
  }

  /** 内容变动后跟随存活边界，范围消失时回到附近的光标。 */
  map(doc: Node, mapping: Mappable): Selection {
    const from = doc.resolve(mapping.map(this.from, 1));
    const to = doc.resolve(mapping.map(this.to, -1));
    return from.pos < to.pos && !from.parent.inlineContent && !to.parent.inlineContent
      ? new BlockRangeSelection(from, to)
      : cursorNear(from);
  }

  /** 序列化编辑器选区。 */
  toJSON() {
    return { type: "noteBlockRange", from: this.from, to: this.to };
  }

  /** 从编辑器记录中恢复框选边界。 */
  static fromJSON(doc: Node, range: { from: number; to: number }): BlockRangeSelection {
    return new BlockRangeSelection(doc.resolve(range.from), doc.resolve(range.to));
  }
}

Selection.jsonID("noteBlockRange", BlockRangeSelection);

/**
 * 标记整块；横向滚动的节点把遮罩放在滚动区域外，确保左右滚动后仍覆盖整行。
 * @param node 需要选中的块级节点。
 * @param pos 节点在文档中的起始位置。
 * @returns 仅用于编辑视图的选区装饰。
 */
export function decorateBlock(node: Node, pos: number): Decoration {
  const scrollable = node.type.name === "table" || node.type.name === "blockMath";
  return Decoration.node(pos, pos + node.nodeSize, {
    class: "dn-editor__block-selection",
    ...(scrollable && { nodeName: "div" }),
  });
}

/** 在松手后的正式选区中复用单块选中的外观，仅在范围或文档变化时构建装饰。 */
export const BlockMarqueeExtension = Extension.create({
  name: "blockMarquee",
  /**
   * 仅在选区或文档变化时重新计算框选高亮。
   * @returns 负责块级选区装饰与按键处理的插件。
   */
  addProseMirrorPlugins() {
    const plugin: Plugin<DecorationSet> = new Plugin({
      state: {
        init: () => DecorationSet.empty,
        /**
         * 沿用未变化的装饰，只标记完整落在框选范围内的块。
         * @param tr 编辑器本次事务。
         * @param previous 上一次块选区的高亮集合。
         * @returns 新文档对应的高亮集合。
         */
        apply(tr, previous) {
          if (!tr.selectionSet && !tr.docChanged) return previous;
          const range = tr.selection;
          if (!(range instanceof BlockRangeSelection)) return DecorationSet.empty;
          const decorations: Decoration[] = [];
          tr.doc.nodesBetween(range.from, range.to, (node, pos) => {
            if (!node.isBlock) return false;
            if (node.type.name === "bulletList" || node.type.name === "orderedList") return true;
            if (pos < range.from || pos + node.nodeSize > range.to) return true;
            decorations.push(decorateBlock(node, pos));
            return false;
          });
          return DecorationSet.create(tr.doc, decorations);
        },
      },
      props: {
        decorations: (state) => plugin.getState(state),
        /**
         * 将取消和删除限制在可处理的选区内，其他按键交还编辑器。
         * @param view 当前编辑视图。
         * @param event 待处理的键盘事件。
         * @returns 是否已消费该事件。
         */
        handleKeyDown(view, event) {
          const { state } = view;
          const range = state.selection;
          const marquee = range instanceof BlockRangeSelection;
          if (
            event.key === "Escape" &&
            (marquee ||
              range instanceof AllSelection ||
              (range instanceof NodeSelection && range.node.isBlock))
          ) {
            event.stopPropagation();
            view.dispatch(state.tr.setSelection(cursorNear(range.$from)));
          } else if (marquee && (event.key === "Delete" || event.key === "Backspace")) {
            view.dispatch(state.tr.deleteSelection().scrollIntoView());
          } else {
            return false;
          }
          return true;
        },
      },
    });
    return [plugin];
  },
});
