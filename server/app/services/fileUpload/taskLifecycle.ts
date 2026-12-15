import { File } from "@/models/file/file";
import { UploadTask } from "@/models/file/uploadTask";
import { withFileFolderStructureLock } from "@/services/fileManagement/structureLock";
import { FileUploadError } from "./errors";
import { serializeUploadedFile } from "./file-dto";
import { isMergeLeaseActive } from "./mergeLease";
import { getUploadedChunkIndices, inspectUpload } from "./storage";
import { cleanupUploadStorage } from "@/services/fileObjectCleanup";
import { getActiveUploadTaskGuard } from "./taskPolicy";
import type { CancelUploadResult, UploadTaskStatusDto } from "./types";

/**
 * 从对象存储查询可复用的分片，只返回 owner 范围内的任务和文件。
 * @param ownerId 上传者 ID。
 * @param uploadId Nubbi 上传任务 ID。
 * @returns 任务的公开状态和分片序号。
 */
export const getUploadTaskStatus = async (
  ownerId: string,
  uploadId: string,
): Promise<UploadTaskStatusDto> => {
  const task = await UploadTask.findOne({
    _id: uploadId,
    ownerId,
    ...getActiveUploadTaskGuard(new Date()),
  }).lean();
  if (!task)
    throw new FileUploadError(404, "UPLOAD_NOT_FOUND", "上传任务已失效");
  const file = await File.findOne({ ownerId, uploadId: task._id }).lean();
  const status = file ? "completed" : task.status;
  const uploadedChunks = getUploadedChunkIndices(
    task,
    status === "completed" ? { state: "complete" } : await inspectUpload(task),
  );
  return {
    uploadId: String(task._id),
    fileName: task.fileName,
    totalSize: task.totalSize,
    folderId: task.folderId ? String(task.folderId) : null,
    uploadedChunks,
    totalChunks: task.totalChunks,
    chunkSize: task.chunkSize,
    status,
    error: task.error,
    expiresAt: task.expiresAt,
    file: file ? serializeUploadedFile(file) : null,
  };
};

/**
 * 在 owner 目录锁内取消任务。先禁止签名和完成请求，待对象清理成功再删除记录。
 * @param ownerId 上传者 ID。
 * @param uploadId Nubbi 上传任务 ID。
 * @returns 是否找到了要取消的任务。
 */
export const cancelUploadTask = (
  ownerId: string,
  uploadId: string,
): Promise<CancelUploadResult> =>
  withFileFolderStructureLock(ownerId, async () => {
    const task = await UploadTask.findOne({ _id: uploadId, ownerId });
    if (!task) return { cancelled: false };
    if (
      task.status === "completed" ||
      (await File.exists({ ownerId, uploadId: task._id }))
    ) {
      throw new FileUploadError(409, "UPLOAD_COMPLETED", "已完成任务不能取消");
    }
    const now = new Date();
    if (
      task.status === "merging" &&
      isMergeLeaseActive(task.mergeLeaseExpiresAt, now)
    ) {
      throw new FileUploadError(409, "UPLOAD_MERGING", "文件合并期间不能取消");
    }
    await UploadTask.updateOne(
      { _id: task._id, ownerId },
      { $set: { cleanupToken: "cancel", expiresAt: now } },
    );
    await cleanupUploadStorage(task);
    await task.deleteOne();
    return { cancelled: true };
  });

/**
 * 在账号注销持有的目录结构锁内逐个回收分片会话，保留失败任务以便重试。
 * @param ownerId 正在注销的用户 ID。
 * @returns 用户上传任务均已回收。
 */
export const deleteUserUploadTasksUnlocked = async (
  ownerId: string,
): Promise<void> => {
  const tasks = await UploadTask.find({ ownerId });
  for (const task of tasks) {
    await UploadTask.updateOne(
      { _id: task._id, ownerId },
      { $set: { cleanupToken: "account", expiresAt: new Date() } },
    );
    await cleanupUploadStorage(task);
    await task.deleteOne();
  }
};
