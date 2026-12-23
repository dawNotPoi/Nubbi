import type { Token } from "markdown-it";
import type { Heading } from "../../src/contracts";

/**
 * 取标题和摘要的可读文字，忽略图片、脚注序号和链接地址。
 * @param inline 段落或标题的行内节点。
 * @returns 合并换行和空白后的纯文本。
 */
export function plainText(inline: Token): string {
  let text = "";
  for (const child of inline.children ?? []) {
    if (child.type === "text" || child.type === "code_inline") text += child.content;
    if (child.type === "softbreak" || child.type === "hardbreak") text += " ";
  }
  return text.replace(/\s+/g, " ").trim();
}

/**
 * 仅隐藏正文起始处与页面标题一致的一级标题，保留后续同名章节。
 * @param tokens 当前文章的块级节点。
 * @param title 页面标题。
 * @returns 无返回值。
 */
function omitRepeatedTitle(tokens: Token[], title: string): void {
  if (tokens[0]?.type !== "heading_open" || tokens[0].tag !== "h1") return;
  const heading = tokens[1];
  if (!heading || heading.children?.some((child) => child.type === "image")) return;
  const normalized = title.normalize().replace(/\s+/g, " ").trim();
  if (normalized && plainText(heading).normalize() === normalized) tokens.splice(0, 3);
}

/** 给正文中的手写章节链接建立别名，忽略标点和大小写。 */
function slug(text: string): string {
  return text.normalize().toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

/**
 * 兼容作者手写的中文锚点和常见的英文标题链接，编码错误时仍保留原链接。
 * @param href Markdown 中的链接地址。
 * @returns 用于匹配章节的名称，不是章节链接时为空。
 */
function linkedHeading(href: string): string {
  if (!href.startsWith("#")) return "";
  try {
    return slug(decodeURIComponent(href.slice(1)));
  } catch {
    return "";
  }
}

/**
 * 沿用旧版源码偏移量生成目录锚点，同名标题据此也能分别跳转。
 * @param tokens 当前文章的块级节点。
 * @param source 原始正文，换行符长度计入偏移量。
 * @param title 文章标题，用于省略重复标题。
 * @returns 与正文中实际标题一一对应的目录项。
 */
export function prepareHeadings(tokens: Token[], source: string, title: string): Heading[] {
  omitRepeatedTitle(tokens, title);
  const lineOffsets = [0];
  for (const match of source.matchAll(/\r\n?|\n/g)) {
    lineOffsets.push(match.index + match[0].length);
  }

  const headings: Heading[] = [];
  const aliases = new Map<string, string>();
  const counts = new Map<string, number>();
  for (const [index, token] of tokens.entries()) {
    if (token.type !== "heading_open") continue;
    const inline = tokens[index + 1];
    const text = inline && plainText(inline);
    if (!text) continue;
    const offset = token.map && lineOffsets[token.map[0]];
    const id = `section-${offset ?? `heading-${index}`}`;
    token.attrSet("id", id);
    token.attrSet("tabindex", "-1");
    headings.push({ id, text, level: Number(token.tag.slice(1)) });

    const name = slug(text);
    if (!name) continue;
    let count = counts.get(name) ?? 0;
    let key = count ? `${name}-${count}` : name;
    // 标题自身也可能带有「-1」等后缀，不能覆盖已占用的别名。
    while (aliases.has(key)) key = `${name}-${++count}`;
    aliases.set(key, `#${id}`);
    counts.set(name, count + 1);
  }

  // 链接可能出现在目标标题之前，等所有标题就绪后再解析。
  const existing = new Set(headings.map(({ id }) => `#${id}`));
  for (const token of tokens) {
    for (const child of token.children ?? []) {
      if (child.type !== "link_open") continue;
      const href = child.attrGet("href") ?? "";
      if (existing.has(href)) continue;
      const target = aliases.get(linkedHeading(href));
      if (target) child.attrSet("href", target);
    }
  }
  return headings;
}
