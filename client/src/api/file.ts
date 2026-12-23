import { collectPages } from "./collectPages";
import request, { getJson } from "./request";

import type {
  BatchDeleteResult,
  BatchMoveResult,
  DeleteResult,
  FileItemKind,
  FileListData,
  FileListParams,
  FileStats,
  FileTarget,
  RecentFilesData,
  RecentFilesParams,
} from "@shared/contracts/file";
import type { FileRecord, FolderRecord } from "./fileRecords";

/** 文件目录查询的固定标识，账号和目录参数由查询键构造函数补齐。 */
export const FILE_LIST_QUERY_KEY = "file-list";
/** 同一账号的桌面与手机首页共享最近五条文件。 */
export const FILE_RECENT_QUERY_KEY = "file-recent";
/** 文件数量、占用和配额统计独立于目录列表缓存。 */
export const FILE_STATS_QUERY_KEY = "file-stats";
/**
 * @param ownerId 当前账号 ID。
 * @returns 当前账号全部文件列表的 key 前缀。
 */
export const fileListQueryRoot = (
  ownerId: string,
): readonly ["account", string, typeof FILE_LIST_QUERY_KEY] =>
  ["account", ownerId, FILE_LIST_QUERY_KEY] as const;

/**
 * @param ownerId 当前账号 ID。
 * @param parentId 目录 ID。
 * @returns 目录查询 key。
 */
export const fileDirectoryQueryKey = (
  ownerId: string,
  parentId?: string | null,
): readonly ["account", string, typeof FILE_LIST_QUERY_KEY, string] =>
  ["account", ownerId, FILE_LIST_QUERY_KEY, parentId ?? "root"] as const;

/**
 * @param ownerId 当前账号 ID。
 * @returns 该账号跨目录的最近文件缓存键。
 */
export const fileRecentQueryKey = (
  ownerId: string,
): readonly ["account", string, typeof FILE_RECENT_QUERY_KEY] =>
  ["account", ownerId, FILE_RECENT_QUERY_KEY] as const;

/**
 * @param ownerId 当前账号 ID。
 * @returns 当前账号存储用量 key。
 */
export const fileStatsQueryKey = (
  ownerId: string,
): readonly ["account", string, typeof FILE_STATS_QUERY_KEY] =>
  ["account", ownerId, FILE_STATS_QUERY_KEY] as const;

/**
 * 按当前目录、搜索、筛选和排序条件加载一页数据。
 * @param params 可省略的目录查询条件。
 * @returns 目录行、分页信息和服务端确认的面包屑。
 */
export const listFiles = (params: FileListParams = {}): Promise<FileListData> =>
  getJson("/file/list", params);

/**
 * @param limit 最近文件的最大条数，默认五条。
 * @returns 当前账号按更新时间倒序排列的文件。
 */
export const fetchRecentFiles = (limit = 5): Promise<RecentFilesData> =>
  getJson("/file/recent", { limit } satisfies RecentFilesParams);

/**
 * 读取与上传配额校验口径一致的存储统计。
 * @returns 已占用和预留的空间、配额以及条目数量。
 */
export const fetchFileStats = (): Promise<FileStats> => getJson("/file/stats");

/**
 * @param name 初始文件夹名称。
 * @param parentId 目标目录，留空时为根目录。
 * @returns 包含最终名称的文件夹记录。
 */
export const createFolder = (name: string, parentId?: string): Promise<FolderRecord> =>
  request("/file/createfolder", { parentId, name });

/**
 * @param targets 本次移动的文件与文件夹。
 * @returns 存在同名项的目录 ID，根目录用 null 表示。
 */
export const getMoveConflicts = (targets: FileTarget[]): Promise<(string | null)[]> =>
  request("/file/move-conflicts", { targets });

/**
 * @returns 逐页读取的完整文件夹目录，避免移动选择器漏掉后续目录。
 */
export const getAllFolders = (): Promise<FolderRecord[]> =>
  collectPages((pagination) => getJson("/file/folders", pagination));

/**
 * 删除单个文件或文件夹。
 * @param fileId 待删除的条目标识。
 * @param kind 条目种类，默认按文件处理。
 * @returns 本次删除和未匹配的记录统计。
 */
export const deleteFile = (fileId: string, kind: FileItemKind = "file"): Promise<DeleteResult> =>
  request("/file/delete", { fileId, kind });

/**
 * 一次提交混合选择的文件与文件夹。
 * @param targets 需要删除的目标及其种类。
 * @returns 实际删除的标识、计数和未匹配的目标。
 */
export const deleteTargetsBatch = (targets: FileTarget[]): Promise<BatchDeleteResult> =>
  request("/file/delete-batch", { targets });

/**
 * 保留原有标识和父级，只更新条目名称。
 * @param itemId 文件或文件夹标识。
 * @param name 用户确认的新名称。
 * @param kind 目标种类，默认按文件处理。
 * @returns 本次重命名的接口响应。
 */
export const renameFile = (
  itemId: string,
  name: string,
  kind: FileItemKind = "file",
): Promise<FileRecord | FolderRecord> => request("/file/rename", { _id: itemId, name, kind });

/**
 * 批量移动后保留每个目标的处理结果，便于处理部分失败。
 * @param targets 待移动的文件和文件夹。
 * @param targetFolderId 接收目录，null 表示根目录。
 * @returns 已移动、跳过与失败的三组记录。
 */
export const moveFileItemsBatch = (
  targets: FileTarget[],
  targetFolderId: string | null,
): Promise<BatchMoveResult> => request("/file/move-batch", { targets, targetFolderId });
