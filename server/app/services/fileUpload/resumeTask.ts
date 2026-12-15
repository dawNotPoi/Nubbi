import { UploadTask } from "@/models/file/uploadTask";
import logger from "@/common/logger";
import { abortMultipart, createMultipart } from "@/services/fileObjectStorage";
import { fileUploadConfig } from "./config";
import { FileUploadError } from "./errors";
import { isMergeLeaseActive } from "./mergeLease";
import { getUploadedChunkIndices, inspectUpload } from "./storage";
import type { InitUploadInput, UploadProgressDto } from "./types";

/**
 * 在 owner 锁内为已持久化的任务建立分片会话，进程丢失尚未登记的会话由 Bucket 生命周期回收。
 * @param task 已拥有独立对象键的任务记录。
 * @returns 对象存储分片会话已成功登记。
 */
export const startTaskMultipart = async (
  task: InstanceType<typeof UploadTask>,
): Promise<void> => {
  const s3UploadId = await createMultipart(
    task,
    task.mimeType || "application/octet-stream",
  );
  try {
    await UploadTask.updateOne(
      { _id: task._id, ownerId: task.ownerId, cleanupToken: null },
      { $set: { s3UploadId } },
    ).orFail();
  } catch (error) {
    await abortMultipart(task, s3UploadId).catch((cleanupError) => {
      logger.warn("分片会话登记失败后未能终止，会由桶生命周期回收", {
        uploadId: String(task._id),
        error: cleanupError,
      });
    });
    throw error;
  }
};

/**
 * 在目录结构锁内验证目标、恢复实际分片并延长任务预留。
 * @param task 在当前账号目录锁内按文件指纹找到的任务。
 * @param input 客户端重选文件的元数据。
 * @param cutoff 请求开始时间。
 * @returns 可供浏览器继续上传的任务。
 */
export const resumeUploadTaskUnlocked = async (
  task: InstanceType<typeof UploadTask>,
  input: InitUploadInput,
  cutoff: Date,
): Promise<UploadProgressDto> => {
  if (task.cleanupToken != null || task.expiresAt <= cutoff) {
    throw new FileUploadError(409, "UPLOAD_EXPIRED", "上传任务已过期");
  }
  if (
    task.status === "merging" &&
    isMergeLeaseActive(task.mergeLeaseExpiresAt, cutoff)
  ) {
    throw new FileUploadError(
      409,
      "UPLOAD_MERGING",
      "文件正在合并，请稍后重试",
    );
  }
  if (
    task.fileName !== input.fileName ||
    String(task.folderId ?? "") !== String(input.folderId ?? "") ||
    task.chunkSize !== input.chunkSize ||
    task.totalChunks !== input.totalChunks
  ) {
    throw new FileUploadError(
      409,
      "FILE_ALREADY_UPLOADING",
      "同一文件存在目标或分片设置不同的上传任务",
    );
  }

  const progress = await inspectUpload(task);
  if (progress.state === "missing") await startTaskMultipart(task);
  const uploadedChunks = getUploadedChunkIndices(task, progress);
  const expiresAt = new Date(Date.now() + fileUploadConfig.taskTtlMs);
  await UploadTask.updateOne(
    { _id: task._id, ownerId: task.ownerId, cleanupToken: null },
    {
      $set: { status: "uploading", error: null, expiresAt },
      $unset: { mergeToken: 1, mergeLeaseExpiresAt: 1 },
    },
  ).orFail();
  return {
    needUpload: true,
    status: "uploading",
    uploadId: String(task._id),
    uploadedChunks,
    expiresAt: expiresAt.toISOString(),
  };
};
