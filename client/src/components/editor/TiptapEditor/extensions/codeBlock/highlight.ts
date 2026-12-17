import { InlineDecoration } from "@tiptap/core";
import type { Node } from "@tiptap/pm/model";
import { common, createLowlight } from "lowlight";
import { MAX_HIGHLIGHT_LENGTH, normalizeCodeBlockLanguage } from "./languages";
import { mermaidLanguage } from "./mermaidLanguage";

const lowlight = createLowlight(common);
lowlight.register("mermaid", mermaidLanguage);
type SyntaxNode = ReturnType<typeof lowlight.highlight>["children"][number];
type Token = { from: number; to: number; className: string };
const tokensByNode = new WeakMap<Node, Token[]>();

/** 以块内相对位置缓存语法色，未修改的代码移动或随列表重排时可直接复用。 */
function tokenize(node: Node): Token[] {
  const cached = tokensByNode.get(node);
  if (cached) return cached;
  const tokens: Token[] = [];
  const language = normalizeCodeBlockLanguage(node.attrs.language);
  if (
    node.content.size > 0 &&
    node.content.size <= MAX_HIGHLIGHT_LENGTH &&
    language !== "plaintext" &&
    lowlight.registered(language)
  ) {
    let offset = 0;
    /** 嵌套语法沿用父级样式，未着色字符也计入文档位置。 */
    function visit(child: SyntaxNode, className: string): void {
      if (child.type === "text") {
        const end = offset + child.value.length;
        if (end > offset && className) tokens.push({ from: offset, to: end, className });
        offset = end;
      } else if (child.type === "element") {
        const names = child.properties.className;
        const nested = Array.isArray(names) ? [className, ...names].join(" ").trim() : className;
        child.children.forEach((item) => visit(item, nested));
      }
    }
    lowlight.highlight(language, node.textContent).children.forEach((child) => visit(child, ""));
  }
  tokensByNode.set(node, tokens);
  return tokens;
}

/** 将变化范围内的代码映射为编辑器装饰，着色不会写入文档或剪贴板。
 * @param doc 当前编辑器文档。
 * @param from 需要重建装饰的范围起点。
 * @param to 需要重建装饰的范围终点。
 * @returns 只作用于代码文本的行内装饰。
 */
export function highlightRange(doc: Node, from: number, to: number): InlineDecoration[] {
  const decorations: InlineDecoration[] = [];
  doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name !== "codeBlock") return !node.isTextblock;
    for (const token of tokenize(node)) {
      decorations.push(
        new InlineDecoration(pos + 1 + token.from, pos + 1 + token.to, { class: token.className }),
      );
    }
    return false;
  });
  return decorations;
}
