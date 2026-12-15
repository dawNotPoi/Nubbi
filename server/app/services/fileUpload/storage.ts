import {
  completeMultipart,
  headObject,
  isMissingMultipart,
  listUploadedParts,
  type ObjectLocation,
  type StoredPart,
} from "@/services/fileObjectStorage";
import { expectedChunkBytes } from "./chunk-math";
import { FileUploadError } from "./errors";

/** 一个上传任务独占对象键；只有该任务的服务端完成操作能发布这个对象。 */
export type MultipartTask = ObjectLocation & {
  s3UploadId?: string | null;
  chunkSize: number;
  totalSize: number;
  totalChunks: number;
};

/** 对象存储可核实的三种状态。 */
type UploadInspection =
  | { state: "complete" | "missing" }
  | { state: "parts"; parts: StoredPart[] };

/** 校验分片编号、实际长度和 S3 提供的 ETag。 */
const validPart = (task: MultipartTask, part: StoredPart): boolean =>
  Number.isInteger(part.partNumber) &&
  Boolean(part.etag) &&
  expectedChunkBytes(
    task.totalSize,
    task.chunkSize,
    task.totalChunks,
    part.partNumber - 1,
  ) === part.size;

/**
 * 核实任务独占键上已完成对象的长度，供完成超时或数据库写入失败后重放。
 * @param task 上传任务的对象位置和预期总长度。
 * @returns 对象已存在且长度匹配时为真。
 */
export const hasCompletedObject = async (
  task: ObjectLocation & { totalSize: number },
): Promise<boolean> => {
  const object = await headObject(task);
  if (!object) return false;
  if (object.size !== task.totalSize) {
    throw new FileUploadError(
      409,
      "UPLOAD_SIZE_INVALID",
      "已上传对象大小与任务不一致",
    );
  }
  return true;
};

/**
 * 按对象存储实际记录恢复分片或完成清单，缺失的会话会再次查验最终对象。
 * @param task 任务对象位置和分片布局。
 * @returns 完成后的对象、仍有效的分片会话，或已经失效的会话。
 */
export const inspectUpload = async (
  task: MultipartTask,
): Promise<UploadInspection> => {
  if (task.s3UploadId) {
    try {
      const parts = await listUploadedParts(task, task.s3UploadId);
      return {
        state: "parts",
        parts,
      };
    } catch (error) {
      if (!isMissingMultipart(error)) throw error;
    }
  }
  return { state: (await hasCompletedObject(task)) ? "complete" : "missing" };
};

/**
 * 将对象存储的分片编号映射为客户端零基序号；已完成的对象允许直接重试落库。
 * @param task 需要恢复的上传任务。
 * @param progress 已从对象存储取得的分片或对象状态。
 * @returns 实际可复用的分片索引。
 */
export const getUploadedChunkIndices = (
  task: MultipartTask,
  progress: UploadInspection,
): number[] => {
  if (progress.state === "complete")
    return Array.from({ length: task.totalChunks }, (_, index) => index);
  return progress.state === "parts"
    ? progress.parts
        .filter((part) => validPart(task, part))
        .map((part) => part.partNumber - 1)
    : [];
};

/**
 * 以存储端实际的完整分片清单完成对象，网络错误后查验该任务独占键的最终状态。
 * @param task 持有完成权的任务。
 * @returns 对象已可读且长度正确。
 */
export const publishMultipart = async (task: MultipartTask): Promise<void> => {
  const progress = await inspectUpload(task);
  if (progress.state === "complete") return;
  if (
    progress.state !== "parts" ||
    !task.s3UploadId ||
    progress.parts.length !== task.totalChunks ||
    progress.parts.some(
      (part, index) => part.partNumber !== index + 1 || !validPart(task, part),
    )
  ) {
    throw new FileUploadError(
      409,
      "CHUNKS_INCOMPLETE",
      "分片缺失或大小不符，请恢复上传",
    );
  }
  try {
    await completeMultipart(task, task.s3UploadId, progress.parts);
  } catch (error) {
    if (await hasCompletedObject(task)) return;
    throw error;
  }
  if (!(await hasCompletedObject(task))) {
    throw new FileUploadError(
      409,
      "UPLOAD_OBJECT_MISSING",
      "上传对象尚未就绪，请稍后重试",
    );
  }
};
