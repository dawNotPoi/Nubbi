import { authNavigationSignal } from "@/lib/auth/auth-navigation";
import request, { ApiRequestError } from "./request";
import type { FileRecord } from "./file";

export interface InitUploadInstantData {
  needUpload: false;
  file: FileRecord;
}

export interface InitUploadPendingData {
  needUpload: true;
  status: "uploading" | "merging" | "failed";
  uploadId: string;
  uploadedChunks: number[];
  expiresAt: string;
}

export type InitUploadTaskData = InitUploadInstantData | InitUploadPendingData;

export const initUploadTask = (param: {
  fileName: string;
  fileHash: string;
  totalSize: number;
  chunkSize: number;
  totalChunks: number;
  folderId?: string;
  mimeType?: string;
}) => request<InitUploadTaskData>("/file/init", param);

/**
 * 每次尝试单独申请分片授权，文件内容直接写入对象存储。
 * @param part 调度器提供的本地分片、任务编号与序号。
 * @param signal 当前分片的暂停、取消或超时信号。
 * @returns 对象存储确认写入后完成。
 */
export async function uploadChunk(
  part: FormData,
  signal: AbortSignal,
): Promise<void> {
  const uploadId = part.get("uploadId");
  const index = part.get("chunkIndex");
  const chunk = part.get("chunk");
  if (typeof uploadId !== "string" || typeof index !== "string" || !(chunk instanceof Blob)) {
    throw new Error("分片上传参数不完整");
  }
  const transferSignal = AbortSignal.any([signal, authNavigationSignal]);
  /** @returns 新签名对应的存储响应，暂停或切换账号后不再签发。 */
  const send = async (): Promise<Response> => {
    transferSignal.throwIfAborted();
    const result = await request<{ url: string }>(
      "/file/upload/part-url",
      { uploadId, chunkIndex: Number(index) },
      "post",
      { signal: transferSignal },
    );
    if (result.code !== 1 || !result.data?.url) {
      throw new Error(result.message || "无法取得分片上传地址");
    }
    return fetch(result.data.url, {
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

export const mergeChunk = (uploadId: string) =>
  request<FileRecord>("/file/merge", { uploadId });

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

export const getUploadTaskStatus = (uploadId: string) =>
  request<UploadTaskStatusData>(
    `/file/upload/${encodeURIComponent(uploadId)}`,
    undefined,
    "get",
  );

export const cancelUploadTask = (uploadId: string) =>
  request<{ cancelled: boolean }>(
    `/file/upload/${encodeURIComponent(uploadId)}`,
    undefined,
    "delete",
  );
