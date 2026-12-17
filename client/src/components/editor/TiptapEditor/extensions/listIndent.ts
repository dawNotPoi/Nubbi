import { Extension } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

const LIST_GUTTER_KEY = new PluginKey<DecorationSet>("orderedListGutters");

/** 多位序号需要更宽的缩进，同一列表按最宽的序号对齐。 */
function getOrderedListGutters(doc: Node): DecorationSet {
  const gutters: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "orderedList") {
      const start = Number(node.attrs.start ?? 1);
      const end = start + node.childCount - 1;
      const digits = Math.max(String(start).length, String(end).length);
      if (digits > 2) {
        gutters.push(
          Decoration.node(pos, pos + node.nodeSize, {
            style: `--editor-marker-digits: ${digits}ch`,
          }),
        );
      }
    }
    return !node.isTextblock;
  });
  return DecorationSet.create(doc, gutters);
}

/** 将列表内的缩进和反缩进交给列表节点处理。 */
export const ListIndentExtension = Extension.create({
  name: "listIndent",

  /** 根据有序列表的序号位数保留缩进空间。 */
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: LIST_GUTTER_KEY,
        state: {
          init: (_, state) => getOrderedListGutters(state.doc),
          apply: (tr, gutters) => (tr.docChanged ? getOrderedListGutters(tr.doc) : gutters),
        },
        props: {
          decorations: (state) => LIST_GUTTER_KEY.getState(state),
        },
      }),
    ];
  },

  /** 只在列表项内处理缩进和反缩进，其他区域保留原有按键行为。 */
  addKeyboardShortcuts() {
    return {
      Tab: ({ editor }) => {
        if (editor.isActive("codeBlock")) {
          return false;
        }

        if (editor.isActive("listItem")) {
          return editor.commands.sinkListItem("listItem");
        }

        return false;
      },
      "Shift-Tab": ({ editor }) => {
        if (editor.isActive("codeBlock")) {
          return false;
        }

        if (editor.isActive("listItem")) {
          return editor.commands.liftListItem("listItem");
        }

        return false;
      },
    };
  },
});
