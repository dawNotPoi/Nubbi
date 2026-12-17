import type { FileRecord } from "@/api/fileRecords";

/** 上传器与等待队列共用的状态。 */
export enum UploadStatus {
  pending = "pending",
  hashing = "hashing",
  initializing = "initializing",
  uploading = "uploading",
  paused = "paused",
  merging = "merging",
  success = "success",
  fail = "fail",
  needsFile = "needsFile",
  cancelled = "cancelled",
}

/** 桌面与移动端统一的状态名称。 */
export const UPLOAD_STATUS_LABEL: Record<UploadStatus, string> = {
  pending: "排队中",
  hashing: "正在校验",
  initializing: "正在初始化",
  uploading: "上传中",
  paused: "已暂停",
  merging: "正在合并",
  needsFile: "等待选择原文件",
  success: "已完成",
  fail: "上传失败",
  cancelled: "已取消",
};

/** 分片状态独立于文件级状态。 */
export enum ChunkStatus {
  pending = "pending",
  uploading = "uploading",
  success = "success",
}

/** 一次进度更新，包括真实传输量和用户看到的分阶段进度。 */
export interface UploadSnapshot {
  hash?: string;
  /** 服务端名额已满时，队首下次可以尝试初始化的时间。 */
  slotRetryAt?: number;
  uploadedBytes?: number;
  status: UploadStatus;
  progress: number;
  speed: number;
  error?: string;
  uploadId?: string;
}

/** 续传只持久化会话元数据，不保存文件内容。 */
export interface UploadSession {
  ownerId: string;
  uploadId: string;
  hash: string;
  name: string;
  size: number;
  folderId?: string;
  folderName?: string;
  chunkSize: number;
  totalChunks: number;
  expiresAt: string;
}

/** 页面与上传引擎之间的指纹仲裁、进度和完成通知。 */
export interface UploadCallbacks {
  canInitialize?: (hash: string) => boolean;
  onChange?: (snapshot: UploadSnapshot) => void;
  onFinish?: (file?: FileRecord) => void;
}

/**
 * @param status 上传状态。
 * @returns 关闭页面是否会中断当前工作。
 */
export const isActiveUploadStatus = (status: UploadStatus): boolean =>
  [
    UploadStatus.pending,
    UploadStatus.hashing,
    UploadStatus.initializing,
    UploadStatus.uploading,
    UploadStatus.paused,
    UploadStatus.merging,
  ].includes(status);

/**
 * @param status 上传状态。
 * @returns 记录是否可以安全地从历史中清除。
 */
export const isFinishedUpload = (status: UploadStatus): boolean =>
  status === UploadStatus.success || status === UploadStatus.cancelled;

/**
 * @param status 上传状态。
 * @returns 初始化和合并有可能立即写入文件，等待确认后再允许取消。
 */
export const canCancelUpload = (status: UploadStatus): boolean =>
  !isFinishedUpload(status) &&
  status !== UploadStatus.merging &&
  status !== UploadStatus.initializing;
