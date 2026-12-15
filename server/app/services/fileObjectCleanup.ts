import { File } from "@/models/file/file";
import {
  abortMultipart,
  deleteObject,
  type ObjectLocation,
} from "@/services/fileObjectStorage";

/**
 * 在账号目录锁内检查所有文件引用，秒传产生的别名也会保留对象。
 * @param location 待回收对象的桶名和对象键。
 * @returns 引用检查和必要的对象删除已完成。
 */
export const deleteUnreferencedObject = async ({
  bucket,
  objectKey,
}: ObjectLocation): Promise<void> => {
  const location = { bucket, objectKey };
  if (!(await File.exists(location))) await deleteObject(location);
};

/**
 * 在 owner 目录锁内回收该任务的未完成会话及零引用对象；任一步失败由任务记录保留重试。
 * @param task 独占的对象位置和可选的分片会话。
 * @returns 完成所有可回收资源的清理。
 */
export const cleanupUploadStorage = async (
  task: ObjectLocation & { s3UploadId?: string | null; status: string },
): Promise<void> => {
  if (!task.s3UploadId) return;
  if (task.status !== "completed") {
    await abortMultipart(task, task.s3UploadId);
  }
  await deleteUnreferencedObject(task);
};
