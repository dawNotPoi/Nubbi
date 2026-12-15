import { File } from "@/models/file/file";
import { UploadTask } from "@/models/file/uploadTask";
import { withFileFolderStructureLock } from "@/services/fileManagement/structureLock";
import { randomUUID } from "node:crypto";
import type { Types } from "mongoose";
import { fileUploadConfig } from "./config";
import { FileUploadError } from "./errors";
import { serializeUploadedFile } from "./file-dto";
import { getMergeLeaseExpiry, isMergeLeaseActive } from "./mergeLease";
import { hasCompletedObject, type MultipartTask } from "./storage";
import { getActiveUploadTaskGuard } from "./taskPolicy";
import type { UploadedFileDto } from "./types";

/** 已获得完成权的任务包含不可重用的对象位置和本次租约令牌。 */
export type ClaimedUploadTask = MultipartTask & {
  _id: unknown;
  folderId?: Types.ObjectId | null;
  fileName: string;
  fileHash: string;
  mimeType?: string | null;
  mergeToken?: string | null;
};

type ClaimUploadResult =
  | { completedFile: UploadedFileDto; task: null }
  | { completedFile: null; task: ClaimedUploadTask };

/**
 * 在 owner 目录锁内恢复已经落库的文件，或为本次完成分配可续期租约。
 * @param ownerId 上传者 ID。
 * @param uploadId Nubbi 上传任务 ID。
 * @returns 完成结果或持有租约的任务。
 */
export const claimUploadForMerge = (
  ownerId: string,
  uploadId: string,
): Promise<ClaimUploadResult> =>
  withFileFolderStructureLock(ownerId, async () => {
    const cutoff = new Date();
    const current = await UploadTask.findOne({ _id: uploadId, ownerId });
    if (!current)
      throw new FileUploadError(404, "UPLOAD_NOT_FOUND", "上传任务已失效");
    if (current.cleanupToken)
      throw new FileUploadError(409, "UPLOAD_EXPIRED", "上传任务正在清理");
    const file = await File.findOne({ ownerId, uploadId: current._id });
    if (file && (await hasCompletedObject(current))) {
      await UploadTask.updateOne(
        { _id: current._id, ownerId },
        {
          $set: { status: "completed", fileId: file._id, error: null },
          $unset: { mergeToken: 1, mergeLeaseExpiresAt: 1 },
        },
      );
      return { completedFile: serializeUploadedFile(file), task: null };
    }
    if (current.expiresAt <= cutoff || current.status === "completed") {
      throw new FileUploadError(
        409,
        "UPLOAD_EXPIRED",
        "任务或已完成的文件已失效",
      );
    }
    if (
      current.status === "merging" &&
      isMergeLeaseActive(current.mergeLeaseExpiresAt, cutoff)
    ) {
      throw new FileUploadError(
        409,
        "UPLOAD_MERGING",
        "文件正在合并，请稍后重试",
      );
    }
    const task = await UploadTask.findOneAndUpdate(
      {
        _id: current._id,
        ownerId,
        ...getActiveUploadTaskGuard(cutoff),
        $or: [
          { status: { $in: ["uploading", "failed"] } },
          { status: "merging", mergeLeaseExpiresAt: { $lte: cutoff } },
          { status: "merging", mergeLeaseExpiresAt: null },
        ],
      },
      {
        $set: {
          status: "merging",
          mergeToken: randomUUID(),
          mergeLeaseExpiresAt: getMergeLeaseExpiry(cutoff),
          error: null,
          expiresAt: new Date(cutoff.getTime() + fileUploadConfig.taskTtlMs),
        },
      },
      { new: true },
    );
    if (!task)
      throw new FileUploadError(
        409,
        "UPLOAD_MERGING",
        "文件正在合并，请稍后重试",
      );
    return { completedFile: null, task };
  });
