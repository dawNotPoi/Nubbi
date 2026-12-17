import { Extension, type MarkdownToken } from "@tiptap/core";
import type { ImageNodeAttrs } from "./types";

/** 首图沿用原有节点属性，使旧笔记和单图命令能直接使用同一个图片节点。 */
interface ImageBlockAttrs extends ImageNodeAttrs {
  additionalImages?: ImageNodeAttrs[];
  galleryCaption?: string | null;
}

/**
 * 按显示顺序读取图片，剥离块级属性，以便排序时说明始终跟随对应图片。
 * @param attrs 图片块属性。
 * @returns 包含首图或其占位状态的图片列表。
 */
export function readImages({
  additionalImages,
  src,
  alt,
  title,
  width,
  height,
  status,
  uploadId,
  errorMessage,
}: ImageBlockAttrs): ImageNodeAttrs[] {
  return [
    { src, alt, title, width, height, status, uploadId, errorMessage },
    ...(additionalImages ?? []),
  ];
}

/**
 * 将第一张图提升为节点属性，同时清理从旧首图继承的可选值。
 * @param images 非空图片列表。
 * @param caption 仅在多图布局中使用的整组图注。
 * @returns 可直接写入节点的完整属性。
 */
export function packImages(images: ImageNodeAttrs[], caption?: string | null): ImageBlockAttrs {
  return {
    src: null,
    alt: null,
    title: null,
    width: null,
    height: null,
    status: "done",
    uploadId: null,
    errorMessage: null,
    ...images[0],
    additionalImages: images.slice(1),
    galleryCaption: images.length > 1 ? (caption ?? null) : null,
  };
}

/**
 * 仅保存已有正式地址的图片，本地预览与失败占位不进入 Markdown。
 * @param attrs 图片块属性。
 * @returns 单张图片语法或包含分组注释的图片序列。
 */
export function imageMarkdown(attrs: ImageBlockAttrs): string {
  const lines = readImages(attrs)
    .filter((image) => image.src)
    .map((image) => {
      const alt = (image.alt ?? "").replace(/[[\]\\]/g, "\\$&");
      const title = (image.title ?? "").replace(/([\\"])/g, "\\$1");
      const url = image.src!;
      const dest = /[\s()<>]/.test(url) ? "<" + url.replace(/[<>\\]/g, "\\$&") + ">" : url;
      return "![" + alt + "](" + dest + (title ? ' "' + title + '"' : "") + ")";
    });
  if (lines.length < 2) return lines[0] ?? "";
  if (attrs.galleryCaption) lines.push("> " + attrs.galleryCaption);
  return ["<!-- nubbi:gallery -->", ...lines, "<!-- /nubbi:gallery -->"].join("\n\n");
}

/**
 * 读取标准图片分词，补全分词器在替代文本中保留的反斜线转义。
 * @param token 已识别的 Markdown 图片。
 * @returns 原图地址、替代文本与图注。
 */
export function markdownImageAttrs(token: MarkdownToken): ImageNodeAttrs {
  return { src: token.href, alt: token.text?.replace(/\\\\/g, "\\"), title: token.title };
}

/** 只识别显式分组，内部图片交给现有 Markdown 分词器处理。 */
export const GalleryMarkdown = Extension.create({
  name: "nubbiGallery",
  markdownTokenizer: {
    name: "nubbiGallery",
    level: "block",
    start: "<!-- nubbi:gallery -->",
    /**
     * 识别按画廊格式保存的 Markdown 图片组。
     * @param source 尚未解析的源文本。
     * @param _tokens 分词器传入的已有标记。
     * @param lexer 用于解析内部内容的分词器。
     * @returns 匹配的画廊标记，未命中时交给其他规则。
     */
    tokenize(source, _tokens, lexer) {
      const match =
        /^<!-- nubbi:gallery -->[ \t]*\n([\s\S]*?)\n<!-- \/nubbi:gallery -->[ \t]*(?:\n|$)/.exec(
          source,
        );
      if (!match) return;
      const lines = match[1].split("\n").filter((line) => line.trim());
      const caption = lines[lines.length - 1]?.startsWith("> ") ? lines.pop()!.slice(2) : null;
      const images: ImageNodeAttrs[] = [];
      for (const line of lines) {
        const tokens = lexer.inlineTokens(line.trim());
        const token = tokens[0];
        if (tokens.length !== 1 || token.type !== "image" || !token.href) return;
        images.push(markdownImageAttrs(token));
      }
      if (images.length)
        return { type: "nubbiGallery", raw: match[0], attrs: packImages(images, caption) };
    },
  },
  parseMarkdown: (token) => ({ type: "image", attrs: token.attrs }),
});
