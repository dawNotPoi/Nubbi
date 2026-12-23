import type { PaginationParams, PaginationResult } from "./pagination";

/** 目录列表的分类筛选值，all 表示不限类型。 */
export type FileCategory =
  | "all"
  | "folder"
  | "document"
  | "image"
  | "video"
  | "audio"
  | "archive"
  | "other";

/** 文件和文件夹共用的排序字段。 */
export type FileSortBy = "name" | "updatedAt";

/** 目录排序方向。 */
export type FileSortOrder = "asc" | "desc";

/** 列表请求允许省略筛选项，根目录没有父级 ID。 */
export type FileListParams = PaginationParams & {
  parentId?: string | null;
  query?: string;
  category?: FileCategory;
  sortBy?: FileSortBy;
  sortOrder?: FileSortOrder;
};

/** 组装列表时服务端使用 Date，经过 JSON 序列化后客户端收到字符串。 */
interface FileListEntry<TDate> {
  _id: string;
  name: string;
  createdAt: TDate | null;
  updatedAt: TDate | null;
}

/** 目录行通过 parentId 指向上级目录。 */
export interface FileFolderItem<TDate = string> extends FileListEntry<TDate> {
  kind: "folder";
  parentId: string | null;
}

/** 文件行包含大小、格式和预览所需的媒体类型。 */
export interface FileEntryItem<TDate = string> extends FileListEntry<TDate> {
  kind: "file";
  extension: string;
  mimeType: string;
  size: number;
  folderId: string | null;
}

/** 先依据 kind 区分目录和文件，再使用各自的专属字段。 */
export type FileListItem<TDate = string> = FileFolderItem<TDate> | FileEntryItem<TDate>;

/** 面包屑从根目录开始，根目录的 ID 为 null。 */
export interface FileBreadcrumb {
  _id: string | null;
  name: string;
}

/** 一页文件和目录及其共同的导航路径。 */
export interface FileListData<TDate = string> extends PaginationResult<FileListItem<TDate>> {
  breadcrumbs: FileBreadcrumb[];
}

/** 跨目录读取最近更新的文件，省略数量时返回至多五条。 */
export type RecentFilesParams = { limit?: number };

/** 最近文件只包含文件行，无目录、分页统计或祖先路径。 */
export interface RecentFilesData<TDate = string> {
  items: FileEntryItem<TDate>[];
}

/** 账号存储用量，正在上传的预留空间单独统计。 */
export interface FileStats {
  usedBytes: number;
  reservedBytes: number;
  quotaBytes: number;
  fileCount: number;
  folderCount: number;
}

/** 移动、删除和重命名按目标种类定位记录。 */
export type FileItemKind = FileListItem["kind"];

/** 批量操作仅需要目标的类型和标识。 */
export type FileTarget = { id: string; kind: FileItemKind };

/** 实际已移动的条目和最终目录。 */
export type MovedItem = FileTarget & { targetFolderId: string | null };

/** 跳过或移动失败的条目需保留具体原因。 */
export type UnmovedItem = FileTarget & { reason: string };

/** 按实际处理结果分组，支持部分成功后只重试失败项。 */
export interface BatchMoveResult {
  moved: MovedItem[];
  skipped: UnmovedItem[];
  failed: UnmovedItem[];
}

/** 删除文件夹时分开统计文件与目录，并返回未匹配的目标。 */
export interface DeleteResult {
  deletedFileCount: number;
  deletedFolderCount: number;
  missingFileIds: string[];
  missingFolderIds: string[];
}

/** 批量删除还返回删除总数和实际删除的标识。 */
export interface BatchDeleteResult extends DeleteResult {
  deletedCount: number;
  deletedIds: string[];
}
