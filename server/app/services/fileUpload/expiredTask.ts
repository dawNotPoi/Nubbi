import { UploadTask } from "@/models/file/uploadTask";
import { randomUUID } from "node:crypto";
import { cleanupUploadStorage } from "@/services/fileObjectCleanup";

/**
 * 在目录结构锁内标记过期任务，终止分片并按引用回收对象，失败保留任务等待重试。
 * @param ownerId 上传者 ID。
 * @param uploadId Nubbi 上传任务 ID。
 * @param cutoff 到期截止时间。
 * @returns 是否找到了待回收任务。
 */
export const cleanupExpiredUploadTaskUnlocked = async (
  ownerId: string,
  uploadId: string,
  cutoff: Date,
): Promise<boolean> => {
  const cleanupToken = randomUUID();
  const task = await UploadTask.findOneAndUpdate(
    { _id: uploadId, ownerId, expiresAt: { $lte: cutoff } },
    { $set: { cleanupToken } },
    { new: true },
  );
  if (!task) return false;
  await cleanupUploadStorage(task);
  await UploadTask.deleteOne({ _id: task._id, ownerId, cleanupToken });
  return true;
};
