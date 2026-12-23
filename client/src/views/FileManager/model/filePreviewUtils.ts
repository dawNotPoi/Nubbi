import { splitFileName } from "@/lib/file/presentation";
import type { FileListItem as FileTableRow } from "@shared/contracts/file";
import {
  ARCHIVE_EXTENSIONS,
  AUDIO_EXTENSIONS,
  IMAGE_EXTENSIONS,
  SHEET_EXTENSIONS,
  SLIDE_EXTENSIONS,
  TEXT_EXTENSIONS,
  VIDEO_EXTENSIONS,
  WORD_EXTENSIONS,
} from "@/lib/file/extensions";

type FilePreviewRecord = Extract<FileTableRow, { kind: "file" }>;

/** 文件夹不能参与 MIME 类型判定。 */
const isFilePreviewRecord = (record?: FileTableRow | null): record is FilePreviewRecord =>
  record?.kind === "file";

/** 文件预览支持的展示分类，用于选择内容渲染方式。 */
export type PreviewCategory =
  | "archive"
  | "image"
  | "pdf"
  | "word"
  | "sheet"
  | "slide"
  | "video"
  | "audio"
  | "text"
  | "other";

/**
 * @param name 原始名称。
 * @returns 小写后缀，点文件和无扩展名文件返回空串。
 */
export const getFileExtension = (name?: string): string =>
  splitFileName(name ?? "")[1]
    .slice(1)
    .toLowerCase();

/** 从已确认的文件记录读取媒体类型。 */
const getRecordMimeType = (record?: FileTableRow | null): string => {
  if (!isFilePreviewRecord(record)) return "";
  return record.mimeType?.toLowerCase().trim() ?? "";
};

/** 去掉响应中的字符集等附加参数。 */
const normalizeMimeType = (mimeType?: string): string =>
  (mimeType || "").toLowerCase().split(";")[0].trim();

/**
 * @param record 文件元数据。
 * @param responseContentType 存储响应的内容类型。
 * @returns 优先使用响应信息的媒体类型。
 */
export const resolveFileMimeType = (
  record?: FileTableRow | null,
  responseContentType?: string,
): string => normalizeMimeType(responseContentType) || getRecordMimeType(record);

/** 按后缀和响应类型统一判断压缩包。 */
const isArchiveFile = (record: FileTableRow, responseContentType?: string): boolean => {
  const extension = getFileExtension(record.name);
  const mimeType = resolveFileMimeType(record, responseContentType);

  return (
    mimeType.includes("zip") ||
    mimeType.includes("compressed") ||
    mimeType.includes("x-rar") ||
    ARCHIVE_EXTENSIONS.has(extension)
  );
};

/** 处理服务端缺少媒体类型的常见图片格式。 */
const isImageFile = (record: FileTableRow, responseContentType?: string): boolean => {
  const extension = getFileExtension(record.name);
  const mimeType = resolveFileMimeType(record, responseContentType);

  return (
    mimeType.startsWith("image/") || mimeType.includes("svg") || IMAGE_EXTENSIONS.has(extension)
  );
};

/**
 * @param record 当前文件。
 * @param responseContentType 可选的实际响应类型。
 * @returns 预览渲染类型。
 */
export const getPreviewCategory = (
  record: FileTableRow,
  responseContentType?: string,
): PreviewCategory => {
  const extension = getFileExtension(record.name);
  const mimeType = resolveFileMimeType(record, responseContentType);

  if (isArchiveFile(record, responseContentType)) {
    return "archive";
  }

  if (isImageFile(record, responseContentType)) {
    return "image";
  }

  if (mimeType === "application/pdf" || extension === "pdf") {
    return "pdf";
  }

  if (mimeType.startsWith("video/") || VIDEO_EXTENSIONS.has(extension)) {
    return "video";
  }

  if (mimeType.startsWith("audio/") || AUDIO_EXTENSIONS.has(extension)) {
    return "audio";
  }

  // Office 的标准媒体类型含 openxmlformats，只有 XML 本身与 +xml 后缀按文本读取。
  if (
    mimeType.startsWith("text/") ||
    mimeType.includes("json") ||
    mimeType === "application/xml" ||
    mimeType.endsWith("+xml") ||
    mimeType.includes("javascript") ||
    mimeType.includes("markdown") ||
    TEXT_EXTENSIONS.has(extension)
  ) {
    return "text";
  }

  if (WORD_EXTENSIONS.has(extension)) {
    return "word";
  }

  if (SHEET_EXTENSIONS.has(extension)) {
    return "sheet";
  }

  if (SLIDE_EXTENSIONS.has(extension)) {
    return "slide";
  }

  return "other";
};

/**
 * @param record 待打开项目。
 * @returns 是否需要跳过在线预览。
 */
export const isArchivePreviewBlocked = (record: FileTableRow): boolean => isArchiveFile(record);
