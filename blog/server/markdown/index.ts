import MarkdownIt, { type Token } from "markdown-it";
import footnote from "markdown-it-footnote";
import type { Heading } from "../../src/contracts";
import { installBlockRules, prepareBlocks } from "./blocks";
import { plainText, prepareHeadings } from "./headings";

const ALLOWED_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);
const md = new MarkdownIt({ html: false, linkify: true }).use(footnote);
installBlockRules(md);

/**
 * 相对路径按普通网页链接校验，不放行可执行协议和内嵌数据。
 * @param value 解析器规范化后的链接或图片地址。
 * @returns 是否保留链接语义，失败时按普通文字显示。
 */
function isSafeLink(value: string): boolean {
  const url = URL.parse(value, "https://blog.invalid/");
  return url !== null && ALLOWED_PROTOCOLS.has(url.protocol);
}

md.validateLink = isSafeLink;

/**
 * 图片位于链接内时保留原有导航，避免在锚点中嵌套放大按钮。
 * @param tokens 一篇文章的块级节点。
 * @returns 无返回值。
 */
function prepareLinks(tokens: Token[]): void {
  for (const block of tokens) {
    let inLink = false;
    for (const child of block.children ?? []) {
      if (child.type === "link_open") {
        inLink = true;
        const href = child.attrGet("href") ?? "";
        // 只匹配阅读页，不改变文集筛选、页内锚点和脚注的导航方式。
        if (/^(?:https?:)?\/\//i.test(href) || /^\/blog\/[a-zA-Z0-9-]+\/?(?:[?#]|$)/.test(href)) {
          child.attrSet("target", "_blank");
          child.attrSet("rel", "noopener noreferrer");
        }
      }
      if (child.type === "link_close") inLink = false;
      if (child.type !== "image") continue;
      child.attrSet("loading", "lazy");
      child.attrSet("decoding", "async");
      child.attrSet("referrerpolicy", "no-referrer");
      if (!inLink) child.type = "zoom_image";
    }
  }
}

/** 图片属性沿用解析器的转义规则，按钮只补充操作语义。 */
md.renderer.rules.zoom_image = (tokens, index, options, env, renderer) => {
  const image = md.renderer.rules.image?.(tokens, index, options, env, renderer) ?? "";
  const label = tokens[index].attrGet("alt");
  const name = label ? `放大图片，${md.utils.escapeHtml(label)}` : "放大图片";
  return `<button type="button" data-zoom aria-label="${name}">${image}</button>`;
};

/**
 * 只从文章或引用的正文段落提取摘要，略过标题、表格、代码、列表和单独成段的图片。
 * @param source 原始 Markdown。
 * @returns 最多 180 个字符的纯文本，无可用段落时为空。
 */
export function summarizeMarkdown(source: string): string {
  const tokens = md.parse(source, {});
  for (const [index, token] of tokens.entries()) {
    if (token.type !== "paragraph_open" || token.level > 1) continue;
    const text = plainText(tokens[index + 1])
      .replace(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\s|$)/i, "")
      .trim();
    if (!text) continue;
    const characters = Array.from(text);
    return characters.length > 180 ? `${characters.slice(0, 179).join("")}…` : text;
  }
  return "";
}

/**
 * 正文、目录与脚注来自同一次解析，每次请求独享节点与脚注上下文。
 * @param source 公开文章的 Markdown 正文。
 * @param title 页面文章标题。
 * @returns 可直接交给阅读器展示的 HTML 与章节目录。
 */
export function renderMarkdown(source: string, title: string): { html: string; headings: Heading[] } {
  const context = {};
  const tokens = md.parse(source, context);
  const headings = prepareHeadings(tokens, source, title);
  prepareBlocks(tokens);
  prepareLinks(tokens);
  return { html: md.renderer.render(tokens, md.options, context), headings };
}
