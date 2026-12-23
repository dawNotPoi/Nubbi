import { Extension } from "@tiptap/core";
import { Fragment, Slice } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";

/** 将符合 Markdown 语法的粘贴文本转换为编辑器内容。 */
export const PasteMarkdownExtension = Extension.create({
  name: "pasteMarkdown",

  /** 为粘贴的 Markdown 文本注册转换入口。 */
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey("pasteMarkdown"),
        props: {
          handlePaste: (view, event) => {
            const text = event.clipboardData?.getData("text/plain");
            if (!text) return false;

            const { $from, $to } = view.state.selection;
            if ($from.sameParent($to) && $from.parent.type.spec.code) {
              const tr = view.state.tr.insertText(text.replace(/\r\n?/g, "\n"));
              view.dispatch(tr.setMeta("paste", true).setMeta("uiEvent", "paste").scrollIntoView());
              return true;
            }

            const html = event.clipboardData?.getData("text/html");
            if (html) {
              // 有实际结构的富文本交给原生粘贴，纯文本外层的简单标签不影响 Markdown 识别。
              const hasStructure = /<(h[1-6]|li|table|a|img|blockquote|code|pre|strong|em)\b/i.test(
                html,
              );
              if (hasStructure) return false;
            }

            if (text.length < 3) return false;

            try {
              const json = this.editor.markdown?.parse(text);
              if (!json?.content?.length) return false;

              const { state } = view;
              const nodes = json.content.map((item) => state.schema.nodeFromJSON(item));
              const paragraph =
                nodes.length === 1 && nodes[0].type === state.schema.nodes.paragraph
                  ? nodes[0]
                  : null;
              // 普通文字沿用原生粘贴，保留当前文字样式及表格的单元格选择语义。
              if (
                paragraph &&
                paragraph.children.every((child) => child.isText && !child.marks.length)
              )
                return false;
              const slice = paragraph
                ? new Slice(paragraph.content, 0, 0)
                : new Slice(Fragment.fromArray(nodes), 0, 0);
              view.dispatch(
                state.tr
                  .replaceSelection(slice)
                  .setMeta("paste", true)
                  .setMeta("uiEvent", "paste")
                  .scrollIntoView(),
              );
              return true;
            } catch {
              return false;
            }
          },
        },
      }),
    ];
  },
});
