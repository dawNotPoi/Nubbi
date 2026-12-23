import { authNavigationSignal } from "@/lib/auth/auth-navigation";
import request, { ApiRequestError } from "./request";
import type { FileRecord } from "./fileRecords";

/** 相同内容已存在时直接返回文件记录，无须再传分片。 */
export interface InitUploadInstantData {
  needUpload: false;
  file: FileRecord;
}

/** 需要传输时返回任务凭据和已完成的分片序号，可用于续传。 */
export interface InitUploadPendingData {
  needUpload: true;
  status: "uploading" | "merging" | "failed";
  uploadId: string;
  uploadedChunks: number[];
  expiresAt: string;
}

/** 用 needUpload 区分秒传完成和待继续上传的任务。 */
export type InitUploadTaskData = InitUploadInstantData | InitUploadPendingData;

/**
 * 用文件摘要和分片信息申请上传任务。
 * @param param 文件属性、分片规格与目标目录。
 * @returns 秒传得到的文件，或需要继续上传的任务。
 */
export const initUploadTask = (param: {
  fileName: string;
  fileHash: string;
  totalSize: number;
  chunkSize: number;
  totalChunks: number;
  folderId?: string;
  mimeType?: string;
}): Promise<InitUploadTaskData> => request("/file/init", param);

/**
 * 每次尝试单独申请分片授权，文件内容直接写入对象存储。
 * @param part 调度器提供的本地分片、任务编号与序号。
 * @param signal 当前分片的暂停、取消或超时信号。
 * @returns 对象存储确认写入后完成。
 */
export async function uploadChunk(part: FormData, signal: AbortSignal): Promise<void> {
  const uploadId = part.get("uploadId");
  const index = part.get("chunkIndex");
  const chunk = part.get("chunk");
  if (typeof uploadId !== "string" || typeof index !== "string" || !(chunk instanceof Blob)) {
    throw new Error("分片上传参数不完整");
  }
  const transferSignal = AbortSignal.any([signal, authNavigationSignal]);
  /**
   * @returns 新签名对应的存储响应，暂停或切换账号后不再签发。
   */
  const send = async (): Promise<Response> => {
    transferSignal.throwIfAborted();
    const result = await request<{ url: string }>(
      "/file/upload/part-url",
      { uploadId, chunkIndex: Number(index) },
      "post",
      { signal: transferSignal },
    );
    if (!result?.url) {
      throw new Error("无法取得分片上传地址");
    }
    return fetch(result.url, {
      method: "PUT",
      body: chunk,
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: transferSignal,
    });
  };
  let response = await send();
  // 签名在发送前过期时重新领取一次；业务接口拒绝授权会直接抛错。
  if (response.status === 403) {
    await response.body?.cancel();
    response = await send();
  }
  if (!response.ok) {
    throw new ApiRequestError(`分片上传失败（${response.status}）`, response.status);
  }
}

/**
 * 通知服务端合并已经上传的分片。
 * @param uploadId 服务端分配的上传任务标识。
 * @returns 合并后可用的文件记录。
 */
export const mergeChunk = (uploadId: string): Promise<FileRecord> =>
  request("/file/merge", { uploadId });

/** 服务端确认的分片进度与合并状态，恢复任务时据此校准本地记录。 */
export interface UploadTaskStatusData {
  uploadId: string;
  fileName: string;
  totalSize: number;
  folderId?: string | null;
  uploadedChunks: number[];
  totalChunks: number;
  chunkSize: number;
  status: "uploading" | "merging" | "completed" | "failed";
  error?: string | null;
  expiresAt: string;
  file?: FileRecord | null;
}

/**
 * 恢复上传前重新核对服务端进度。
 * @param uploadId 待恢复或检查的任务标识。
 * @returns 任务状态和已接收分片等信息。
 */
export const getUploadTaskStatus = (uploadId: string): Promise<UploadTaskStatusData> =>
  request(`/file/upload/${encodeURIComponent(uploadId)}`, undefined, "get");

/**
 * 通知服务端放弃本次上传。
 * @param uploadId 待取消的任务标识。
 * @returns 服务端是否确认取消。
 */
export const cancelUploadTask = (uploadId: string): Promise<{ cancelled: boolean }> =>
  request(`/file/upload/${encodeURIComponent(uploadId)}`, undefined, "delete");
