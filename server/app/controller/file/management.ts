import type { BatchDeleteResult, DeleteResult, FileTarget } from "@shared/contracts/file";
import { httpError } from "@/common/http-error";
import {
  deleteOwnedTargets,
  type DeleteTarget,
} from "@/services/fileManagement/delete";
import { listFiles, listRecentFiles } from "@/services/fileManagement/list";
import { getMoveConflicts, moveFileBatch, moveFileItem } from "@/services/fileManagement/move";
import { getFileStats } from "@/services/fileManagement/stats";
import type {
  FileListInput,
  MoveBatchInput,
  MoveFileInput,
} from "@/services/fileManagement/input-types";

/**
 * @param ownerId 当前账号。
 * @param targets 待移动的项目。
 * @returns 目录树需要标记的同名冲突目录。
 */
export const getManagedMoveConflicts = (
  ownerId: string,
  targets: FileTarget[],
): Promise<(string | null)[]> => getMoveConflicts(ownerId, targets);

/** 删除单个文件/文件夹的输入参数 */
type DeleteItemInput = {
  fileId: string;
  kind: DeleteTarget["kind"];
};

/** 批量删除的输入参数 */
type DeleteBatchInput = {
  fileIds?: string[];
  targets?: FileTarget[];
};

/** 没有任何目标被删除时抛出 404 */
const assertAnyDeleted = (result: {
  filesToDelete: unknown[];
  folderIdsToDelete: string[];
}): void => {
  if (!result.filesToDelete.length && !result.folderIdsToDelete.length) {
    throw httpError(404, "File or folder not found");
  }
};

/**
 * 在当前账号范围内查询一个目录。
 * @param ownerId 已认证的账号 ID。
 * @param input 已填入分页和排序默认值的查询条件。
 * @returns 文件与文件夹混排的一页记录和面包屑。
 */
export const getManagedFileList = (
  ownerId: string,
  input: FileListInput,
): ReturnType<typeof listFiles> => listFiles(ownerId, input);

/**
 * @param ownerId 已认证的账号 ID。
 * @param limit 最近文件的最大返回条数。
 * @returns 当前账号跨目录的最近文件。
 */
export const getManagedRecentFiles = (
  ownerId: string,
  limit: number,
): ReturnType<typeof listRecentFiles> => listRecentFiles(ownerId, limit);

/**
 * @param ownerId 已认证的账号 ID。
 * @returns 账号已用空间、预留空间、配额和条目数量。
 */
export const getManagedFileStats = (
  ownerId: string,
): ReturnType<typeof getFileStats> => getFileStats(ownerId);

/**
 * @param ownerId 已认证的账号 ID。
 * @param input 被移动的条目和目标目录。
 * @returns 最终目录或本次跳过移动的原因。
 */
export const moveManagedItem = (
  ownerId: string,
  input: MoveFileInput,
): ReturnType<typeof moveFileItem> => moveFileItem(ownerId, input);

/**
 * @param ownerId 已认证的账号 ID。
 * @param input 被移动的条目集合和共同目标目录。
 * @returns 成功、跳过和失败的条目，供客户端按实际结果更新列表。
 */
export const moveManagedBatch = (
  ownerId: string,
  input: MoveBatchInput,
): ReturnType<typeof moveFileBatch> => moveFileBatch(ownerId, input);

/**
 * 文件夹删除数量包含实际清理的后代。
 * @param ownerId 已认证的账号 ID。
 * @param input 文件或文件夹标识及类型。
 * @returns 分开统计的文件和文件夹删除结果。
 */
export const deleteManagedItem = async (
  ownerId: string,
  input: DeleteItemInput,
): Promise<DeleteResult> => {
  const result = await deleteOwnedTargets(ownerId, [
    { id: input.fileId, kind: input.kind },
  ]);
  assertAnyDeleted(result);
  return {
    deletedFileCount: result.filesToDelete.length,
    deletedFolderCount: result.folderIdsToDelete.length,
    missingFileIds: result.missingFileIds,
    missingFolderIds: result.missingFolderIds,
  };
};

/**
 * 合并混合目标和旧版文件 ID 列表，仅返回实际完成删除的标识。
 * @param ownerId 已认证的账号 ID。
 * @param input 待删除的条目。
 * @returns 实际删除的标识、数量和未找到的目标。
 */
export const deleteManagedBatch = async (
  ownerId: string,
  input: DeleteBatchInput,
): Promise<BatchDeleteResult> => {
  const targets: DeleteTarget[] = [
    ...(input.targets ?? []),
    ...(input.fileIds ?? []).map((id) => ({ id, kind: "file" as const })),
  ];
  const result = await deleteOwnedTargets(ownerId, targets);
  assertAnyDeleted(result);
  const deletedIds = [
    ...result.filesToDelete.map(({ _id }) => String(_id)),
    ...result.folderIdsToDelete,
  ];

  return {
    deletedCount: deletedIds.length,
    deletedFileCount: result.filesToDelete.length,
    deletedFolderCount: result.folderIdsToDelete.length,
    deletedIds,
    missingFileIds: result.missingFileIds,
    missingFolderIds: result.missingFolderIds,
  };
};
