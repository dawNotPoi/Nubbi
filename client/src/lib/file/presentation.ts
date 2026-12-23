import {
  ARCHIVE_EXTENSIONS,
  AUDIO_EXTENSIONS,
  IMAGE_EXTENSIONS,
  SHEET_EXTENSIONS,
  SLIDE_EXTENSIONS,
  TEXT_EXTENSIONS,
  VIDEO_EXTENSIONS,
  WORD_EXTENSIONS,
} from "./extensions";

/**
 * 列表优先紧凑，上传限制保留两位小数，避免把上限四舍五入到整数。
 * @param rawSize 文件字节数。
 * @param mode 普通列表使用紧凑模式，上传说明使用限制模式。
 * @returns 适合列表、空间与传输进度的紧凑大小。
 */
export const formatFileSize = (
  rawSize?: number | string,
  mode: "compact" | "limit" = "compact",
): string => {
  const size = Number(rawSize);
  if (!Number.isFinite(size) || size < 0) return "—";
  if (size === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.max(0, Math.min(Math.floor(Math.log(size) / Math.log(1024)), 4));
  const value = size / 1024 ** index;
  const compactPrecision = value >= 10 || index === 0 ? 0 : 1;
  const precision = mode === "limit" ? 2 : compactPrecision;
  return `${Number(value.toFixed(precision))} ${units[index]}`;
};

/**
 * @param name 原始文件名。
 * @returns 独立截断的主名和带点号的扩展名。
 */
export function splitFileName(name: string): [string, string] {
  const dot = name.lastIndexOf(".");
  return dot < 1 || dot === name.length - 1 ? [name, ""] : [name.slice(0, dot), name.slice(dot)];
}

/** 文件列表与上传任务共用的最小图标信息。 */
export interface FileIdentity {
  name: string;
  kind?: "file" | "folder";
  mimeType?: string;
}

/**
 * @param item 文件名、类型和可选的媒体类型。
 * @returns 图标类别。服务端仍负责目录列表的分类筛选。
 */
export function fileCategory(item: FileIdentity): string {
  if (item.kind === "folder") return "文件夹";
  const suffix = splitFileName(item.name)[1].slice(1).toLowerCase();
  const mime = item.mimeType ?? "";
  if (mime.startsWith("image/") || IMAGE_EXTENSIONS.has(suffix)) return "图片";
  if (mime.startsWith("video/") || VIDEO_EXTENSIONS.has(suffix)) return "视频";
  if (mime.startsWith("audio/") || AUDIO_EXTENSIONS.has(suffix)) return "音频";
  if (ARCHIVE_EXTENSIONS.has(suffix)) return "压缩包";
  if (
    suffix === "pdf" ||
    TEXT_EXTENSIONS.has(suffix) ||
    WORD_EXTENSIONS.has(suffix) ||
    SHEET_EXTENSIONS.has(suffix) ||
    SLIDE_EXTENSIONS.has(suffix)
  )
    return "文档";
  return "其他";
}
