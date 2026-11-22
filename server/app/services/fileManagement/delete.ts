import { File } from "@/models/file/file";
import { Folder } from "@/models/file/folder";
import type { ObjectLocation } from "@/services/fileObjectStorage";
import {
  enqueueStorageCleanup,
  processStorageCleanupUnlocked,
} from "@/services/storageCleanupQueue";
import { collectFolderSubtrees } from "./moveGraph";
import { withFileFolderStructureLock } from "./structureLock";

/** 删除目标类型 */
export type DeleteTargetKind = "file" | "folder";
export type DeleteTarget = { id: string; kind: DeleteTargetKind };

/** 待删除的文件记录 */
type FileToDelete = ObjectLocation & { _id: unknown };
/** 删除目标解析结果 */
export type DeleteTargetsResult = {
  filesToDelete: FileToDelete[];
  folderIdsToDelete: string[];
  missingFileIds: string[];
  missingFolderIds: string[];
};

/**
 * 展开选中的目录，直接选中且同时位于子目录中的文件只计入一次。
 * @param userId 已认证的账号。
 * @param targets 待删除的文件与目录。
 * @returns 该账号可删除的记录以及缺失的目标。
 */
const resolveDeleteTargets = async (
  userId: string,
  targets: DeleteTarget[],
): Promise<DeleteTargetsResult> => {
  const fileIds = [
    ...new Set(targets.filter(({ kind }) => kind === "file").map(({ id }) => id)),
  ];
  const folderIds = [
    ...new Set(targets.filter(({ kind }) => kind === "folder").map(({ id }) => id)),
  ];
  const directFiles = fileIds.length
    ? await File.find({
        _id: { $in: fileIds },
        ownerId: userId,
        status: "active",
      }).select("_id bucket objectKey").lean()
    : [];
  const directFileIds = new Set(directFiles.map(({ _id }) => String(_id)));
  const missingFileIds = fileIds.filter((id) => !directFileIds.has(id));

  if (folderIds.length === 0) {
    return {
      filesToDelete: directFiles,
      folderIdsToDelete: [],
      missingFileIds,
      missingFolderIds: [],
    };
  }

  const ownedFolders = await Folder.find({ ownerId: userId }).select(
    "_id parentId",
  ).lean();
  const graph = new Map(ownedFolders.map(({ _id, parentId }) => [
    String(_id), parentId ? String(parentId) : null,
  ] as const));
  const missingFolderIds = folderIds.filter((id) => !graph.has(id));
  const folderIdsToDelete = [...collectFolderSubtrees(graph, folderIds)];

  const nestedFiles = folderIdsToDelete.length
    ? await File.find({
        ownerId: userId,
        status: "active",
        folderId: { $in: folderIdsToDelete },
      }).select("_id bucket objectKey").lean()
    : [];
  const additionalFiles = nestedFiles.filter(({ _id }) => !directFileIds.has(String(_id)));
  return {
    filesToDelete: [...directFiles, ...additionalFiles],
    folderIdsToDelete,
    missingFileIds,
    missingFolderIds,
  };
};

/** 无锁删除：删除文件记录并入队物理文件清理，级联删除文件夹 */
const deleteOwnedTargetsUnlocked = async (
  userId: string,
  targets: DeleteTarget[],
) => {
  const resolved = await resolveDeleteTargets(userId, targets);
  const { filesToDelete, folderIdsToDelete } = resolved;
  if (filesToDelete.length) {
    await enqueueStorageCleanup(userId, filesToDelete);
    await File.deleteMany({
      _id: { $in: filesToDelete.map(({ _id }) => _id) },
      ownerId: userId,
      status: "active",
    });
    await processStorageCleanupUnlocked(userId, filesToDelete);
  }
  if (folderIdsToDelete.length) {
    await Folder.deleteMany({
      _id: { $in: folderIdsToDelete },
      ownerId: userId,
    });
  }
  return resolved;
};

/**
 * 在当前账号目录结构锁内删除文件及目录。
 * @param userId 已认证的目标账号。
 * @param targets 待删除文件或目录。
 * @returns 删除目标及未找到的标识。
 */
export const deleteOwnedTargets = (
  userId: string,
  targets: DeleteTarget[],
): Promise<DeleteTargetsResult> => {
  const task = () => deleteOwnedTargetsUnlocked(userId, targets);
  return targets.length > 0
    ? withFileFolderStructureLock(userId, task)
    : task();
};
