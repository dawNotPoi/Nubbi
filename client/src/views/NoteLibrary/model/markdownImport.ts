import type { NoteMetaEntry } from "@shared/contracts/note";
import { Lexer } from "marked";

const MARKDOWN_FILE_PATTERN = /\.(md|markdown)$/i;

/** 从 Markdown 文本提取的笔记创建字段。 */
export type MarkdownImportDraft = {
  content: string;
  meta: NoteMetaEntry[];
  tags: string[];
  title: string;
};

/**
 * @param file 通过拖放或文件选择器提供的本地文件。
 * @returns 文件名是否使用可导入的 Markdown 扩展名。
 */
export const isMarkdownFile = (file: File): boolean => MARKDOWN_FILE_PATTERN.test(file.name);

/** 文件名用于标题时省略扩展名。 */
const stripMarkdownExtension = (fileName: string): string =>
  fileName.replace(MARKDOWN_FILE_PATTERN, "");

/** 去掉元数据标量两端的引号。 */
const stripWrappingQuotes = (value: string): string => value.replace(/^["']|["']$/g, "").trim();

/** 标题缺失时返回空串，以便后续尝试正文标题或文件名。 */
const normalizeTitle = (value?: string): string => stripWrappingQuotes(value ?? "");

/** 仅解析文件开头的键值元数据，保留正文原始空白。 */
const parseFrontmatter = (text: string): { markdown: string; meta: Record<string, string> } => {
  const match = text.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  if (!match) return { markdown: text, meta: {} };

  const meta = match[1].split(/\r?\n/).reduce<Record<string, string>>((result, line) => {
    const separatorIndex = line.indexOf(":");
    if (separatorIndex <= 0) return result;

    const key = line.slice(0, separatorIndex).trim().toLowerCase();
    const value = line.slice(separatorIndex + 1).trim();
    if (key && value) result[key] = stripWrappingQuotes(value);
    return result;
  }, {});

  return { markdown: text.slice(match[0].length), meta };
};

/** 兼容方括号列表以及中英文逗号分隔的标签。 */
const parseTags = (value?: string): string[] => {
  if (!value) return [];

  return value
    .replace(/^\[|\]$/g, "")
    .split(/[,，]/)
    .map((tag) => stripWrappingQuotes(tag.trim()))
    .filter(Boolean);
};

/**
 * 从顶层 Markdown 结构读取标题与元数据，保留代码和正文的源文本空白。
 * @param fileName 用于标题回退和来源记录的文件名。
 * @param text 文件原文。
 * @returns 可直接创建笔记的导入草稿。
 */
export const parseMarkdownImport = (fileName: string, text: string): MarkdownImportDraft => {
  const normalizedText = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const { markdown, meta } = parseFrontmatter(normalizedText);
  const tokens = Lexer.lex(markdown);
  const heading = tokens.find((token) => token.type === "heading" && token.depth === 1);
  const headingTitle = heading?.type === "heading" ? normalizeTitle(heading.text) : "";
  const title =
    normalizeTitle(meta.title) || headingTitle || stripMarkdownExtension(fileName) || "未命名文档";

  const headingOffset = heading && headingTitle === title ? markdown.indexOf(heading.raw) : -1;
  const removeHeading =
    heading &&
    headingOffset >= 0 &&
    !markdown.slice(0, headingOffset).trim() &&
    tokens.find((token) => token.type !== "space") === heading;
  return {
    content: removeHeading ? markdown.slice(headingOffset + heading.raw.length) : markdown,
    meta: Object.entries({
      ...meta,
      importedFrom: fileName,
      type: meta.type || "markdown",
    })
      .filter(([key]) => key !== "title" && key !== "status" && key !== "tags")
      .map(([key, value]) => ({ key, value, type: "text" })),
    tags: parseTags(meta.tags),
    title,
  };
};
