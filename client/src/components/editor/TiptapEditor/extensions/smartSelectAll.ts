import { Extension } from "@tiptap/core";
import { cursorNear, decorateBlock } from "./blockMarquee/selection";
import {
  AllSelection,
  EditorState,
  NodeSelection,
  Plugin,
  PluginKey,
  TextSelection,
} from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";

type SmartSelectMode = "idle" | "line-selected" | "all-selected";

const SMART_SELECT_ALL_KEY = new PluginKey<SmartSelectMode>("smartSelectAll");

/**
 * 使用浏览器排版后的行边界，折行交界处沿用光标实际停留的一侧。
 * @param view 接收快捷键的正文视图。
 * @param selection 当前文字选区，已有划选时以活动端所在行为准。
 * @returns 限于当前文本块内一行的文字选区。
 */
function selectCurrentLine(view: EditorView, selection: TextSelection): TextSelection {
  const native = view.dom.ownerDocument.getSelection();
  if (!native?.focusNode || !view.dom.contains(native.focusNode)) return selection;
  // 点击后立即按快捷键时，浏览器光标可能先于编辑器的选区更新。
  const caret = view.state.doc.resolve(view.posAtDOM(native.focusNode, native.focusOffset));
  const $head = caret.parent.inlineContent ? caret : selection.$head;
  // 源码视图按原始换行横向滚动，直接取文档边界也能避开折叠预览和着色节点。
  if ($head.parent.type.name === "codeBlock") {
    const source = $head.parent.textContent;
    const offset = $head.parentOffset;
    const start = offset === 0 ? 0 : source.lastIndexOf("\n", offset - 1) + 1;
    const newline = source.indexOf("\n", offset);
    const end = newline < 0 ? source.length : newline;
    return TextSelection.create(view.state.doc, $head.start() + start, $head.start() + end);
  }
  if (!native.isCollapsed) native.collapse(native.focusNode, native.focusOffset);
  native.modify("move", "backward", "lineboundary");
  native.modify("extend", "forward", "lineboundary");
  if (!native.rangeCount) return selection;

  const range = native.getRangeAt(0);
  const from = Math.max($head.start(), view.posAtDOM(range.startContainer, range.startOffset));
  const to = Math.min($head.end(), view.posAtDOM(range.endContainer, range.endOffset));
  return from <= to ? TextSelection.create(view.state.doc, from, to) : selection;
}

/** 文字由浏览器高亮；仅给选中的代码边缘补上内边距遮罩。 */
function inlineCodeEdges(state: EditorState, selection: TextSelection): DecorationSet {
  if (selection.empty) return DecorationSet.empty;
  const code = state.schema.marks.code;
  const edges: Decoration[] = [];
  state.doc.nodesBetween(selection.from, selection.to, (node, pos, parent, index) => {
    if (!node.isText || !code.isInSet(node.marks) || !parent) return;
    const end = pos + node.nodeSize;
    const classes: string[] = [];
    if (selection.from <= pos && !code.isInSet(parent.maybeChild(index - 1)?.marks ?? [])) {
      classes.push("dn-editor__code-start-selected");
    }
    if (selection.to >= end && !code.isInSet(parent.maybeChild(index + 1)?.marks ?? [])) {
      classes.push("dn-editor__code-end-selected");
    }
    if (classes.length) edges.push(Decoration.inline(pos, end, { class: classes.join(" ") }));
  });
  return DecorationSet.create(state.doc, edges);
}

/** 按选区类型绘制文字边缘或整块遮罩。 */
const createSelectionDecorations = (editorState: EditorState): DecorationSet => {
  const { doc, selection } = editorState;

  if (selection instanceof TextSelection) return inlineCodeEdges(editorState, selection);
  if (selection instanceof NodeSelection && selection.node.isBlock) {
    return DecorationSet.create(doc, [decorateBlock(selection.node, selection.from)]);
  }
  if (SMART_SELECT_ALL_KEY.getState(editorState) !== "all-selected") {
    return DecorationSet.empty;
  }

  const decorations: Decoration[] = [];

  doc.forEach((node, pos) => {
    decorations.push(decorateBlock(node, pos));
  });

  return DecorationSet.create(editorState.doc, decorations);
};

/** 按当前编辑上下文处理全选快捷键，避免误选外围页面。 */
export const SmartSelectAllExtension = Extension.create({
  name: "smartSelectAll",

  /** 根据当前光标上下文选择局部内容或整个文档。 */
  addKeyboardShortcuts() {
    return {
      "Mod-a": () => {
        const { state, view } = this.editor;
        const { selection } = state;
        const tr = state.tr;
        if (selection instanceof TextSelection && selection.$from.sameParent(selection.$to)) {
          if (SMART_SELECT_ALL_KEY.getState(state) !== "line-selected") {
            tr.setSelection(selectCurrentLine(view, selection)).setMeta(
              SMART_SELECT_ALL_KEY,
              "line-selected",
            );
            view.dispatch(tr.scrollIntoView());
            return true;
          }
          if (selection.$head.parent.type.name === "codeBlock") {
            view.dispatch(
              tr
                .setSelection(NodeSelection.create(state.doc, selection.$head.before()))
                .scrollIntoView(),
            );
            return true;
          }
        }
        view.dispatch(
          tr
            .setSelection(new AllSelection(state.doc))
            .setMeta(SMART_SELECT_ALL_KEY, "all-selected"),
        );
        return true;
      },
    };
  },

  /** 维护分阶段全选状态，并在焦点离开编辑区域后清理选区。 */
  addProseMirrorPlugins() {
    const menuSelector = `[data-format-menu-owner="${this.editor.instanceId}"]`;
    return [
      new Plugin<SmartSelectMode>({
        key: SMART_SELECT_ALL_KEY,
        state: {
          init: () => "idle",
          /**
           * 根据显式命令推进全选阶段，普通编辑或换选区时重置。
           * @param tr 当前事务。
           * @param mode 上一次的全选阶段。
           * @param previous 事务执行前的编辑状态。
           * @returns 下一次全选时使用的阶段。
           */
          apply(tr, mode, previous) {
            const next = tr.getMeta(SMART_SELECT_ALL_KEY) as SmartSelectMode | undefined;
            if (next) return next;
            if (tr.docChanged || (tr.selectionSet && !tr.selection.eq(previous.selection)))
              return "idle";
            return mode;
          },
        },
        props: {
          decorations: createSelectionDecorations,
        },
        /**
         * 监听焦点离开，操作所属格式菜单时仍保留原选区。
         * @param view 当前编辑器视图。
         * @returns 包含事件解绑方法的插件视图。
         */
        view(view) {
          const doc = view.dom.ownerDocument;

          /** 格式菜单挂在弹层中，键盘移入当前编辑器的菜单时仍可操作原选区。 */
          function ownsFocus(target: EventTarget | null): boolean {
            return (
              target instanceof Element &&
              (view.dom.contains(target) || !!target.closest(menuSelector))
            );
          }

          /** 离开编辑范围时同时释放文档选区和浏览器留在正文中的文字高亮。 */
          function onFocusOut(event: FocusEvent): void {
            if (!ownsFocus(event.target) || ownsFocus(event.relatedTarget)) return;
            const { state } = view;
            const native = doc.getSelection();
            if (
              native &&
              !native.isCollapsed &&
              view.dom.contains(native.anchorNode) &&
              view.dom.contains(native.focusNode)
            ) {
              native.removeAllRanges();
            }
            if (
              !state.selection.empty ||
              SMART_SELECT_ALL_KEY.getState(state) === "line-selected"
            ) {
              view.dispatch(
                state.tr
                  .setSelection(cursorNear(state.selection.$from))
                  .setMeta(SMART_SELECT_ALL_KEY, "idle"),
              );
            }
          }
          doc.addEventListener("focusout", onFocusOut);
          return { destroy: () => doc.removeEventListener("focusout", onFocusOut) };
        },
      }),
    ];
  },
});
