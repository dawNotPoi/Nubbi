import logger from "@/common/logger";
import { UploadTask } from "@/models/file/uploadTask";
import { signUploadPart } from "@/services/fileObjectStorage";
import { expectedChunkBytes } from "./chunk-math";
import { fileUploadConfig } from "./config";
import { FileUploadError } from "./errors";
import { finalizeUploadFile } from "./finalizeTask";
import { claimUploadForMerge } from "./mergeClaim";
import { startMergeLeaseRenewal } from "./mergeLease";
import { getActiveUploadTaskGuard } from "./taskPolicy";
import type { UploadedFileDto, UploadChunkInput } from "./types";

/**
 * 对当前用户的单个分片签名。分片长度进入签名，浏览器按已知长度的 Blob 发起 PUT。
 * @param ownerId 上传者 ID。
 * @param input 任务 ID 和零基分片序号。
 * @returns 只允许写入该分片的短时地址。
 */
export const getUploadPartUrl = async (
  ownerId: string,
  input: UploadChunkInput,
): Promise<{ url: string }> => {
  const cutoff = new Date();
  const task = await UploadTask.findOneAndUpdate(
    {
      _id: input.uploadId,
      ownerId,
      ...getActiveUploadTaskGuard(cutoff),
      status: { $in: ["uploading", "failed"] },
      totalChunks: { $gt: input.chunkIndex },
    },
    {
      $set: {
        status: "uploading",
        error: null,
        expiresAt: new Date(cutoff.getTime() + fileUploadConfig.taskTtlMs),
      },
    },
    { new: true },
  );
  if (!task) {
    if (!(await UploadTask.exists({ _id: input.uploadId, ownerId }))) {
      throw new FileUploadError(404, "UPLOAD_NOT_FOUND", "上传任务已失效");
    }
    throw new FileUploadError(
      409,
      "UPLOAD_NOT_WRITABLE",
      "上传任务或分片不可写入，请重新初始化",
    );
  }
  if (!task.s3UploadId)
    throw new FileUploadError(
      409,
      "UPLOAD_NOT_WRITABLE",
      "上传会话尚未建立，请重新初始化",
    );
  const bytes = expectedChunkBytes(
    task.totalSize,
    task.chunkSize,
    task.totalChunks,
    input.chunkIndex,
  );
  if (bytes === null)
    throw new FileUploadError(400, "CHUNK_SIZE_INVALID", "分片序号不正确");
  return {
    url: await signUploadPart(
      task,
      task.s3UploadId,
      input.chunkIndex + 1,
      bytes,
    ),
  };
};

/**
 * 校验对象存储分片的实际编号、长度及 ETag，发布对象后按相同任务 ID 幂等落库。
 * @param ownerId 上传者 ID。
 * @param uploadId Nubbi 上传任务 ID。
 * @returns 已完成的公开文件。
 */
export const completeUpload = async (
  ownerId: string,
  uploadId: string,
): Promise<UploadedFileDto> => {
  const claimed = await claimUploadForMerge(ownerId, uploadId);
  if (claimed.completedFile) return claimed.completedFile;
  const task = claimed.task;
  const mergeToken = task.mergeToken!;
  const stopRenewal = startMergeLeaseRenewal(ownerId, uploadId, mergeToken);
  try {
    return await finalizeUploadFile(ownerId, task);
  } catch (error) {
    const publicError =
      error instanceof FileUploadError
        ? error
        : new FileUploadError(
            503,
            "UPLOAD_MERGE_FAILED",
            "文件完成失败，请稍后重试",
          );
    if (!(error instanceof FileUploadError))
      logger.error("完成对象上传失败", { uploadId, error });
    // 保留对象或现有分片，避免提交结果不明确时破坏下次重试。
    await UploadTask.updateOne(
      {
        _id: uploadId,
        ownerId,
        status: "merging",
        mergeToken,
        ...getActiveUploadTaskGuard(new Date()),
      },
      {
        $set: { status: "failed", error: publicError.message },
        $unset: { mergeToken: 1, mergeLeaseExpiresAt: 1 },
      },
    ).catch((updateError) =>
      logger.warn("记录上传失败状态失败", { uploadId, error: updateError }),
    );
    throw publicError;
  } finally {
    stopRenewal();
  }
};
