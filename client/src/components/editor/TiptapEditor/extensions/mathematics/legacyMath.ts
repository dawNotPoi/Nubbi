import { Extension } from "@tiptap/core";

/** 兼容早期笔记对 LaTeX 字符的二次转义。 */
function normalizeLegacyLatex(latex: string): string {
  return latex
    .replace(/\\\\(?=[A-Za-z])/g, "\\")
    .replace(/\\_/g, "_")
    .replace(/&amp;/g, "&");
}

/** 只把旧笔记约定的符号表达式视为未显式标注的公式。 */
function isLikelyLegacyInlineMath(value: string): boolean {
  const latex = normalizeLegacyLatex(value).trim();
  if (!latex || [...latex].some((character) => character.charCodeAt(0) > 127)) {
    return false;
  }
  if (/^(?:https?:\/\/|mailto:)/i.test(latex)) return false;

  if (/^[A-Za-z]$/.test(latex)) return true;
  if (/^\d+[A-Za-z]$/.test(latex)) return true;
  if (latex === "pos") return true;
  if (/\\[A-Za-z]+|[_^{}]/.test(latex)) return true;

  const symbolicTerms = latex.split(",").map((term) => term.trim());
  return (
    symbolicTerms.length > 1 &&
    symbolicTerms.every((term) => /^(?:[A-Za-z]|pos|\d+[A-Za-z](?:[+-]\d+)?)$/.test(term))
  );
}

/** 由 Markdown 在普通行内内容中识别旧式公式，代码节点由其自身的分词器消费。 */
export const LegacyInlineMath = Extension.create({
  name: "legacyInlineMath",
  markdownTokenizer: {
    name: "legacyInlineMath",
    level: "inline",
    start: (source) => source.search(/\\?\(/),
    /** 兼容旧版公式标记，未匹配时继续执行其他 Markdown 规则。 */
    tokenize(source) {
      const explicit = /^\\\((.+?)\\\)/.exec(source);
      const match = explicit ?? /^\(([^()\n]+)\)/.exec(source);
      if (!match || (!explicit && !isLikelyLegacyInlineMath(match[1]))) return;
      return {
        type: "legacyInlineMath",
        raw: match[0],
        text: normalizeLegacyLatex(match[1]).trim(),
      };
    },
  },
  parseMarkdown: (token) => ({ type: "inlineMath", attrs: { latex: token.text } }),
});

/** 在块级分词阶段读取旧式独立公式，保留外围列表或引用结构。 */
export const LegacyBlockMath = Extension.create({
  name: "legacyBlockMath",
  markdownTokenizer: {
    name: "legacyBlockMath",
    level: "block",
    start: (source) => source.search(/^(?: {0,3}#{1,6}[ \t]+| {0,3})\\\[[ \t]*$/m),
    /** 兼容旧版公式标记，未匹配时继续执行其他 Markdown 规则。 */
    tokenize(source) {
      const match =
        /^(?: {0,3}#{1,6}[ \t]+| {0,3})\\\[[ \t]*\n([\s\S]*?)\n[ \t]*\\\][ \t]*(?:\n|$)/.exec(
          source,
        );
      if (!match) return;
      return {
        type: "legacyBlockMath",
        raw: match[0],
        text: normalizeLegacyLatex(match[1]).trim(),
      };
    },
  },
  parseMarkdown: (token) => ({ type: "blockMath", attrs: { latex: token.text } }),
});
