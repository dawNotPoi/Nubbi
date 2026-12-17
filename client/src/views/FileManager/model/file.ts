import type { FileCategory, FileListItem, FileSortBy, FileSortOrder } from "@shared/contracts/file";
import dayjs from "dayjs";
import { formatFileSize, splitFileName } from "@/lib/file/presentation";

/** 目录列表的固定分页大小。 */
export const FILE_PAGE_SIZE = 20;
/** 文件夹创建后立即进入行内命名。 */
export const DEFAULT_FOLDER_NAME = "新建文件夹";

/** 目录工具栏可选的排序方式，与请求的排序参数对应。 */
export type FileSortMode = "updated-desc" | "updated-asc" | "name-asc" | "name-desc";

/** 行选择时的修饰键状态 */
export type FileSelectModifiers = {
  shiftKey?: boolean;
  toggleKey?: boolean;
};

/** 桌面与移动端共用的服务端筛选项。 */
export const CATEGORY_OPTIONS: Array<{ value: FileCategory; label: string }> = [
  { value: "all", label: "全部类型" },
  { value: "folder", label: "文件夹" },
  { value: "document", label: "文档" },
  { value: "image", label: "图片" },
  { value: "video", label: "视频" },
  { value: "audio", label: "音频" },
  { value: "archive", label: "压缩包" },
  { value: "other", label: "其他" },
];

/** 移动端排序选项，桌面通过列头切换。 */
export const SORT_OPTIONS: Array<{ value: FileSortMode; label: string }> = [
  { value: "updated-desc", label: "最近修改" },
  { value: "updated-asc", label: "最早修改" },
  { value: "name-asc", label: "名称 A–Z" },
  { value: "name-desc", label: "名称 Z–A" },
];

/**
 * @param mode 界面保存的排序方式。
 * @returns 服务端查询使用的字段和顺序。
 */
export const resolveSort = (
  mode: FileSortMode,
): {
  sortBy: FileSortBy;
  sortOrder: FileSortOrder;
} => {
  const [field, order] = mode.split("-") as ["updated" | "name", FileSortOrder];
  return { sortBy: field === "updated" ? "updatedAt" : "name", sortOrder: order };
};

/**
 * @param value 最近修改时间。
 * @returns 列表短日期，近两天保留时分。
 */
export const formatFileDate = (value?: string | null): string => {
  if (!value) return "—";
  const date = dayjs(value);
  if (!date.isValid()) return "—";
  const today = dayjs();
  if (date.isSame(today, "day")) return `今天 ${date.format("HH:mm")}`;
  if (date.isSame(today.subtract(1, "day"), "day")) {
    return `昨天 ${date.format("HH:mm")}`;
  }
  return date.year() === today.year() ? date.format("M 月 D 日") : date.format("YYYY-MM-DD");
};

/**
 * @param value 最近修改时间。
 * @returns 时间列悬停时显示的完整时间戳。
 */
export const formatFileFullDate = (value?: string | null): string => {
  if (!value) return "";
  const date = dayjs(value);
  return date.isValid() ? date.format("YYYY-MM-DD HH:mm:ss") : "";
};

/**
 * @param item 当前行。
 * @returns 文件夹标签或大写后缀。
 */
export const getFileTypeLabel = (item: FileListItem): string => {
  if (item.kind === "folder") return "文件夹";
  const storedExtension = item.extension?.replace(/^\./, "").trim() ?? "";
  const extension = storedExtension || splitFileName(item.name)[1].slice(1);
  return extension ? extension.toUpperCase() : "文件";
};

/**
 * @param item 文件或文件夹。
 * @returns 紧凑的类型与大小摘要。
 */
const getFileTypeAndSize = (item: FileListItem): string =>
  item.kind === "folder" ? "文件夹" : `${getFileTypeLabel(item)} · ${formatFileSize(item.size)}`;

/**
 * @param item 当前项目。
 * @returns 移动端第二行信息。
 */
export const getFileMobileMeta = (item: FileListItem): string =>
  `${getFileTypeAndSize(item)} · ${formatFileDate(item.updatedAt)}`;

/**
 * @param error 捕获的错误。
 * @param fallback 无详细信息时的提示。
 * @returns 适合用户查看的错误说明。
 */
export const getErrorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message.trim() ? error.message : fallback;

/**
 * 交由浏览器直接下载，避免将大文件缓存在页面内存中。
 * @param url 带附件响应头的短期对象存储链接。
 * @param fileName 显示的文件名，跨域下载以服务端响应头为准。
 * @returns 无返回值。
 */
export const downloadFromUrl = (url: string, fileName: string): void => {
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.referrerPolicy = "no-referrer";
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
};
