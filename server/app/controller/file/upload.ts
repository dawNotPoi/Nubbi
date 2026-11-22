import {
  completeUpload,
  getUploadPartUrl,
} from "@/services/fileUpload/chunkTask";
import { initializeUpload } from "@/services/fileUpload/initTask";
import { prepareFileUploadInfrastructure } from "@/services/fileUpload/maintenance";
import {
  cancelUploadTask,
  getUploadTaskStatus,
} from "@/services/fileUpload/taskLifecycle";
import type {
  InitUploadInput,
  UploadChunkInput,
} from "@/services/fileUpload/types";

/**
 * 确认数据库索引后初始化或恢复分片会话。
 * @param ownerId 上传者 ID。
 * @param input 文件元数据和分片布局。
 * @returns 秒传结果或上传任务。
 */
export const initUpload = async (
  ownerId: string,
  input: InitUploadInput,
): ReturnType<typeof initializeUpload> => {
  await prepareFileUploadInfrastructure();
  return initializeUpload(ownerId, input);
};

/**
 * 为直传发放短时写入权限。
 * @param ownerId 上传者 ID。
 * @param input 任务和零基分片序号。
 * @returns 签名地址。
 */
export const signUploadChunk = (
  ownerId: string,
  input: UploadChunkInput,
): ReturnType<typeof getUploadPartUrl> => getUploadPartUrl(ownerId, input);

/**
 * 完成对象并持久化文件。
 * @param ownerId 上传者 ID。
 * @param uploadId 上传任务 ID。
 * @returns 公开文件信息。
 */
export const mergeUpload = (
  ownerId: string,
  uploadId: string,
): ReturnType<typeof completeUpload> => completeUpload(ownerId, uploadId);

/**
 * 查询任务和存储端的断点。
 * @param ownerId 上传者 ID。
 * @param uploadId 上传任务 ID。
 * @returns 公开的上传状态。
 */
export const getUploadStatus = (
  ownerId: string,
  uploadId: string,
): ReturnType<typeof getUploadTaskStatus> =>
  getUploadTaskStatus(ownerId, uploadId);

/**
 * 取消未完成任务。
 * @param ownerId 上传者 ID。
 * @param uploadId 上传任务 ID。
 * @returns 取消结果。
 */
export const cancelUpload = (
  ownerId: string,
  uploadId: string,
): ReturnType<typeof cancelUploadTask> => cancelUploadTask(ownerId, uploadId);
