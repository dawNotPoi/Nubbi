import { File } from "@/models/file/file";
import { allocateItemName } from "@/services/fileManagement/itemName";
import { UploadTask } from "@/models/file/uploadTask";
import { withFileFolderStructureLock } from "@/services/fileManagement/structureLock";
import path from "node:path";
import { fileUploadConfig } from "./config";
import { FileUploadError } from "./errors";
import { serializeUploadedFile } from "./file-dto";
import { assertOwnedUploadFolder } from "./folderValidation";
import type { ClaimedUploadTask } from "./mergeClaim";
import { getActiveUploadTaskGuard } from "./taskPolicy";
import { publishMultipart } from "./storage";
import type { UploadedFileDto } from "./types";

/**
 * 在目录锁内复核租约和目标文件夹，完成对象后才发布文件，避免与账号删除交错。
 * @param ownerId 上传者 ID。
 * @param task 持有完成租约的分片任务。
 * @returns 已落库文件的公开字段。
 */
export const finalizeUploadFile = (
  ownerId: string,
  task: ClaimedUploadTask,
): Promise<UploadedFileDto> =>
  withFileFolderStructureLock(ownerId, async () => {
    /** 长时间的远端请求结束后重新计算时间，失去完成权的进程不能发布文件。 */
    const leaseGuard = (cutoff: Date) => ({
      _id: task._id,
      ownerId,
      status: "merging",
      mergeToken: task.mergeToken,
      mergeLeaseExpiresAt: { $gt: cutoff },
      ...getActiveUploadTaskGuard(cutoff),
    });
    if (!(await UploadTask.exists(leaseGuard(new Date()))))
      throw new FileUploadError(409, "UPLOAD_EXPIRED", "上传完成租约已失效");
    await assertOwnedUploadFolder(ownerId, task.folderId, "final");
    await publishMultipart(task);
    const name = await allocateItemName(ownerId, task.folderId ?? null, task.fileName, "file");
    if (!(await UploadTask.exists(leaseGuard(new Date()))))
      throw new FileUploadError(409, "UPLOAD_EXPIRED", "上传完成租约已失效");
    const file = await File.findOneAndUpdate(
      { ownerId, uploadId: task._id },
      {
        $setOnInsert: {
          name,
          extension: path.extname(name),
          mimeType: task.mimeType,
          size: task.totalSize,
          hash: task.fileHash,
          folderId: task.folderId,
          ownerId,
          uploadId: task._id,
          bucket: task.bucket,
          objectKey: task.objectKey,
          status: "active",
        },
      },
      { upsert: true, new: true },
    );
    const marked = await UploadTask.updateOne(leaseGuard(new Date()), {
      $set: {
        status: "completed",
        fileId: file._id,
        error: null,
        expiresAt: new Date(Date.now() + fileUploadConfig.taskTtlMs),
      },
      $unset: { mergeToken: 1, mergeLeaseExpiresAt: 1 },
    });
    if (!marked.matchedCount)
      throw new FileUploadError(409, "UPLOAD_EXPIRED", "上传完成租约已失效");
    return serializeUploadedFile(file);
  });
