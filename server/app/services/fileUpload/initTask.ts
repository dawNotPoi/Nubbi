import { File } from "@/models/file/file";
import { allocateItemName } from "@/services/fileManagement/itemName";
import { UploadTask } from "@/models/file/uploadTask";
import { withFileFolderStructureLock } from "@/services/fileManagement/structureLock";
import { createObjectLocation, headObject } from "@/services/fileObjectStorage";
import path from "node:path";
import { fileUploadConfig } from "./config";
import { FileUploadError } from "./errors";
import { cleanupExpiredUploadTaskUnlocked } from "./expiredTask";
import { assertOwnedUploadFolder } from "./folderValidation";
import { assertUploadQuota, countActiveUploadTasks } from "./reservation";
import { resumeUploadTaskUnlocked, startTaskMultipart } from "./resumeTask";
import { cleanupUploadStorage } from "@/services/fileObjectCleanup";
import type {
  InitUploadInput,
  InitializeUploadResult,
  UploadProgressDto,
} from "./types";
import { serializeUploadedFile } from "./file-dto";

/** 查验同用户、同指纹、同大小的活跃文件，再在锁内新增逻辑文件引用。 */
const createInstantFile = async (ownerId: string, input: InitUploadInput) => {
  const source = await File.findOne({
    ownerId,
    hash: input.fileHash,
    size: input.totalSize,
    status: "active",
  });
  if (!source || (await headObject(source))?.size !== input.totalSize)
    return null;
  await assertUploadQuota(ownerId, input.totalSize);
  await assertOwnedUploadFolder(ownerId, input.folderId, "final");
  const name = await allocateItemName(ownerId, input.folderId ?? null, input.fileName, "file");
  return File.create({
    name,
    extension: path.extname(name),
    mimeType: input.mimeType || source.mimeType,
    size: input.totalSize,
    hash: input.fileHash,
    folderId: input.folderId || null,
    ownerId,
    bucket: source.bucket,
    objectKey: source.objectKey,
    status: "active",
  });
};

/** 先持久化对象键和预留，再创建分片会话，使中断后的初始化可恢复。 */
const createUploadTask = async (
  ownerId: string,
  input: InitUploadInput,
): Promise<UploadProgressDto> => {
  if (
    (await countActiveUploadTasks(ownerId)) >= fileUploadConfig.maxActiveTasks
  ) {
    throw new FileUploadError(429, "TOO_MANY_UPLOADS", "未完成上传任务过多");
  }
  await assertUploadQuota(ownerId, input.totalSize);
  const task = await UploadTask.create({
    ...createObjectLocation(ownerId),
    ownerId,
    fileHash: input.fileHash,
    fileName: input.fileName,
    totalSize: input.totalSize,
    folderId: input.folderId || null,
    mimeType: input.mimeType,
    chunkSize: input.chunkSize,
    totalChunks: input.totalChunks,
    status: "uploading",
    expiresAt: new Date(Date.now() + fileUploadConfig.taskTtlMs),
  });
  try {
    await startTaskMultipart(task);
  } catch (error) {
    // 尚未登记会话时没有分片签名可以流出，立即释放配额；结果不明确的已登记会话可在下次恢复。
    await UploadTask.deleteOne({ _id: task._id, ownerId, s3UploadId: null });
    throw error;
  }
  return {
    needUpload: true,
    status: "uploading",
    uploadId: String(task._id),
    uploadedChunks: [],
    expiresAt: task.expiresAt.toISOString(),
  };
};

/**
 * 恢复任务、在用户内秒传或创建新的直接上传会话。
 * @param ownerId 上传者 ID。
 * @param input 文件属性、分片布局和目标目录。
 * @returns 秒传文件或可继续上传的任务。
 */
export const initializeUpload = (
  ownerId: string,
  input: InitUploadInput,
): Promise<InitializeUploadResult> =>
  withFileFolderStructureLock(ownerId, async () => {
    await assertOwnedUploadFolder(ownerId, input.folderId);
    const cutoff = new Date();
    const filter = {
      ownerId,
      fileHash: input.fileHash,
      totalSize: input.totalSize,
    };
    let existing = await UploadTask.findOne(filter);
    if (existing && existing.expiresAt <= cutoff) {
      await cleanupExpiredUploadTaskUnlocked(
        ownerId,
        String(existing._id),
        cutoff,
      );
      existing = await UploadTask.findOne(filter);
    }
    if (existing && existing.status !== "completed") {
      return resumeUploadTaskUnlocked(existing, input, cutoff);
    }
    const instantFile = await createInstantFile(ownerId, input);
    if (instantFile)
      return { needUpload: false, file: serializeUploadedFile(instantFile) };
    if (existing) {
      await cleanupUploadStorage(existing);
      await existing.deleteOne();
    }
    return createUploadTask(ownerId, input);
  });
