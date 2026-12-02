import type { MetaEntry } from "@/api/note";
import { Lexer } from "marked";

const MARKDOWN_FILE_PATTERN = /\.(md|markdown)$/i;

export type MarkdownImportDraft = {
  content: string;
  meta: MetaEntry[];
  tags: string[];
  title: string;
};

export const isMarkdownFile = (file: File) =>
  MARKDOWN_FILE_PATTERN.test(file.name);

const stripMarkdownExtension = (fileName: string) =>
  fileName.replace(MARKDOWN_FILE_PATTERN, "");

const stripWrappingQuotes = (value: string) =>
  value.replace(/^["']|["']$/g, "").trim();

const normalizeTitle = (value?: string) => {
  const title = stripWrappingQuotes(value ?? "");
  return title || "";
};

const parseFrontmatter = (text: string) => {
  const match = text.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  if (!match) return { markdown: text, meta: {} as Record<string, string> };

  const meta = match[1].split(/\r?\n/).reduce<Record<string, string>>(
    (result, line) => {
      const separatorIndex = line.indexOf(":");
      if (separatorIndex <= 0) return result;

      const key = line.slice(0, separatorIndex).trim().toLowerCase();
      const value = line.slice(separatorIndex + 1).trim();
      if (key && value) result[key] = stripWrappingQuotes(value);
      return result;
    },
    {},
  );

  return { markdown: text.slice(match[0].length), meta };
};

const parseTags = (value?: string) => {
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
export const parseMarkdownImport = (
  fileName: string,
  text: string,
): MarkdownImportDraft => {
  const normalizedText = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const { markdown, meta } = parseFrontmatter(normalizedText);
  const tokens = Lexer.lex(markdown);
  const heading = tokens.find(token => token.type === "heading" && token.depth === 1);
  const headingTitle = heading?.type === "heading" ? normalizeTitle(heading.text) : "";
  const title =
    normalizeTitle(meta.title) ||
    headingTitle ||
    stripMarkdownExtension(fileName) ||
    "未命名文档";

  const headingOffset = heading && headingTitle === title ? markdown.indexOf(heading.raw) : -1;
  const removeHeading = heading && headingOffset >= 0 && !markdown.slice(0, headingOffset).trim() && tokens.find(token => token.type !== "space") === heading;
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
