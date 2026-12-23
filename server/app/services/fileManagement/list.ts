import { httpError } from "@/common/http-error";
import { buildPaginationResult } from "@/common/pagination";
import type {
  FileBreadcrumb,
  FileEntryItem,
  FileFolderItem,
  FileListData,
  RecentFilesData,
} from "@shared/contracts/file";
import { File } from "@/models/file/file";
import { Folder } from "@/models/file/folder";
import {
  buildCategoryFilter,
  buildPageSlices,
  buildStableSort,
  escapeSearchText,
} from "./listFilters";
import type { FileListInput } from "./input-types";

/** 两种文件列表都只读取可公开给所属账号的展示字段。 */
const FILE_LIST_FIELDS = "_id name extension mimeType size folderId createdAt updatedAt";

/** 文件列表查询的 MongoDB 过滤条件类型 */
type MongoFilter = Record<string, unknown>;

/** 文件夹文档结构 */
type FolderDocument = {
  _id: unknown;
  name: string;
  parentId?: unknown;
  createdAt?: Date;
  updatedAt?: Date;
};

type FileDocument = FolderDocument & {
  extension?: string | null;
  mimeType?: string | null;
  size: number;
  folderId?: unknown;
};

/**
 * 将数据库标识转为目录行中的字符串，时间交给响应层序列化。
 * @param folder 查询返回的目录。
 * @returns 可放进目录列表的文件夹行。
 */
export const serializeFolderItem = (
  folder: FolderDocument,
): FileFolderItem<Date> => ({
  _id: String(folder._id),
  kind: "folder" as const,
  name: folder.name,
  parentId: folder.parentId ? String(folder.parentId) : null,
  createdAt: folder.createdAt ?? null,
  updatedAt: folder.updatedAt ?? null,
});

/**
 * 为旧文件补齐媒体类型和扩展名，保持列表字段稳定。
 * @param file 查询返回的文件。
 * @returns 可放进目录列表的文件行。
 */
export const serializeFileItem = (file: FileDocument): FileEntryItem<Date> => ({
  _id: String(file._id),
  kind: "file" as const,
  name: file.name,
  extension: file.extension ?? "",
  mimeType: file.mimeType ?? "application/octet-stream",
  size: file.size,
  folderId: file.folderId ? String(file.folderId) : null,
  createdAt: file.createdAt ?? null,
  updatedAt: file.updatedAt ?? null,
});

/**
 * 在账号的全部目录中按最近更新时间取文件，同一时间按标识稳定排序。
 * @param ownerId 当前账号 ID。
 * @param limit 路由已校验的最大条数。
 * @returns 仅含有效文件的最近列表。
 */
export const listRecentFiles = async (
  ownerId: string,
  limit: number,
): Promise<RecentFilesData<Date>> => {
  const files = await File.find({ ownerId, status: "active" })
    .select(FILE_LIST_FIELDS)
    .sort({ updatedAt: -1, _id: -1 })
    .limit(limit)
    .lean();

  return { items: files.map(serializeFileItem) };
};

/** 构建面包屑路径，检测文件夹层级循环 */
const getBreadcrumbs = async (
  ownerId: string,
  parentId: string | null,
): Promise<FileBreadcrumb[]> => {
  const breadcrumbs: FileBreadcrumb[] = [
    { _id: null, name: "全部文件" },
  ];
  if (!parentId) return breadcrumbs;

  const ancestors: FileBreadcrumb[] = [];
  const visited = new Set<string>();
  let currentId: string | null = parentId;

  while (currentId) {
    if (visited.has(currentId) || visited.size >= 200) {
      throw httpError(409, "文件夹层级存在循环，无法生成路径");
    }
    visited.add(currentId);

    const folder = (await Folder.findOne({ _id: currentId, ownerId })
      .select("_id name parentId")
      .lean()) as FolderDocument | null;
    if (!folder) {
      throw httpError(404, "当前文件夹不存在或无权访问");
    }
    ancestors.push({ _id: String(folder._id), name: folder.name });
    currentId = folder.parentId ? String(folder.parentId) : null;
  }

  return breadcrumbs.concat(ancestors.reverse());
};

/** 构建名称模糊搜索过滤条件 */
const buildNameFilter = (query: string): MongoFilter =>
  query
    ? { name: { $regex: escapeSearchText(query), $options: "i" } }
    : {};

/**
 * 按同一组筛选和排序条件对目录与文件混合分页。
 * @param ownerId 当前账号 ID。
 * @param input 目录、分类、搜索、排序和分页条件。
 * @returns 当前页的混合条目、分页信息和目录路径。
 */
export const listFiles = async (
  ownerId: string,
  input: FileListInput,
): Promise<FileListData<Date>> => {
  const { parentId, category, query, limit, offset, sortBy, sortOrder } = input;
  const includeFolders = category === "all" || category === "folder";
  const includeFiles = category !== "folder";
  const nameFilter = buildNameFilter(query);
  const folderFilter: MongoFilter = {
    ownerId,
    parentId,
    ...nameFilter,
  };
  const fileFilter: MongoFilter = {
    ownerId,
    folderId: parentId,
    status: "active",
    ...nameFilter,
    ...buildCategoryFilter(category),
  };

  const [breadcrumbs, folderCount, fileCount] = await Promise.all([
    getBreadcrumbs(ownerId, parentId),
    includeFolders ? Folder.countDocuments(folderFilter) : 0,
    includeFiles ? File.countDocuments(fileFilter) : 0,
  ]);
  const slices = buildPageSlices(folderCount, offset, limit);
  const sort = buildStableSort(sortBy, sortOrder);

  const [folders, files] = await Promise.all([
    slices.folderLimit > 0
      ? Folder.find(folderFilter)
          .select("_id name parentId createdAt updatedAt")
          .sort(sort)
          .skip(slices.folderSkip)
          .limit(slices.folderLimit)
          .lean()
      : [],
    slices.fileLimit > 0 && includeFiles
      ? File.find(fileFilter)
          .select(FILE_LIST_FIELDS)
          .sort(sort)
          .skip(slices.fileSkip)
          .limit(slices.fileLimit)
          .lean()
      : [],
  ]);
  const items = [
    ...(folders as FolderDocument[]).map(serializeFolderItem),
    ...files.map(serializeFileItem),
  ];

  return {
    ...buildPaginationResult(items, folderCount + fileCount, { limit, offset }),
    breadcrumbs,
  };
};
