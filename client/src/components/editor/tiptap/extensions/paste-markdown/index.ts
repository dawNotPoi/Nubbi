import { Extension } from "@tiptap/core";
import { Fragment, Slice } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";

export const PasteMarkdownExtension = Extension.create({
  name: "pasteMarkdown",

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
              // Skip if the HTML has meaningful structure beyond wrapping plain text.
              // Simple wrappers (e.g. <html><body><p>text</body></html>) are trivial.
              const hasStructure = /<(h[1-6]|li|table|a|img|blockquote|code|pre|strong|em)\b/i.test(html);
              if (hasStructure) return false;
            }

            if (text.length < 3) return false;

            try {
              const json = this.editor.markdown?.parse(text);
              if (!json?.content?.length) return false;

              const { state } = view;
              const nodes = json.content.map(item => state.schema.nodeFromJSON(item));
              const paragraph = nodes.length === 1 && nodes[0].type === state.schema.nodes.paragraph
                ? nodes[0] : null;
              // 普通文字沿用原生粘贴，保留当前文字样式及表格的单元格选择语义。
              if (paragraph && paragraph.children.every(child => child.isText && !child.marks.length)) return false;
              const slice = paragraph
                ? new Slice(paragraph.content, 0, 0)
                : new Slice(Fragment.fromArray(nodes), 0, 0);
              view.dispatch(state.tr.replaceSelection(slice).setMeta("paste", true).setMeta("uiEvent", "paste").scrollIntoView());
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
