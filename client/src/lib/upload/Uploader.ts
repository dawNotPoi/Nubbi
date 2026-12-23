import { cancelUploadTask, initUploadTask, mergeChunk } from "@/api/fileUpload";
import { calculateFileHash } from "./hash";
import { ApiRequestError } from "@/api/request";
import { getHashProgressWeight } from "./progress";
import { ChunkUploadRunner } from "./chunkRunner";
import { UploadStatus, type UploadCallbacks, type UploadSnapshot } from "./model";
import {
  removeUploadSession,
  removeUploadSessionsByFingerprint,
  saveUploadSession,
} from "./session";

const SLOT_RETRY_DELAY_MS = 5000;

/** 按文件体积分配分片长度，恢复时保持相同的分片策略。 */
const getChunkSize = (fileSize: number): number => {
  if (fileSize >= 1024 ** 3) return 20 * 1024 ** 2;
  if (fileSize >= 100 * 1024 ** 2) return 10 * 1024 ** 2;
  return 5 * 1024 ** 2;
};

/** 管理单个文件从计算摘要到分片合并的任务生命周期。 */
export class Uploader {
  private status = UploadStatus.pending;
  private abortController = new AbortController();
  private mergeStarted = false;
  private retryMerge = false;
  private uploadId?: string;
  private hash = "";
  private snapshot: UploadSnapshot = {
    status: UploadStatus.pending,
    progress: 0,
    speed: 0,
  };
  private readonly chunkSize: number;
  private readonly totalChunks: number;
  private readonly runner: ChunkUploadRunner;

  /**
   * @param options 文件、目标目录、恢复信息及本地状态回调。
   */
  constructor(
    private readonly options: UploadCallbacks & {
      file: File;
      ownerId: string;
      folderId?: string;
      folderName?: string;
      hash?: string;
      uploadId?: string;
    },
  ) {
    this.hash = options.hash ?? "";
    this.uploadId = options.uploadId;
    this.chunkSize = getChunkSize(options.file.size);
    this.totalChunks = Math.ceil(options.file.size / this.chunkSize);
    this.runner = new ChunkUploadRunner({
      file: options.file,
      chunkSize: this.chunkSize,
      totalChunks: this.totalChunks,
      getUploadId: () => this.uploadId!,
      getSignal: () => this.abortController.signal,
      canRun: () => this.status === UploadStatus.uploading,
      onProgress: (progress, speed) =>
        this.emit({
          progress,
          speed,
          uploadedBytes: this.runner.getUploadedBytes(),
          error: undefined,
        }),
      onError: (error) => this.fail(error),
      onComplete: () => void this.complete(),
    });
  }

  /** 更新单个任务，队列只订阅调度需要的字段。 */
  private emit(update: Partial<UploadSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...update, status: this.status };
    this.options.onChange?.(this.snapshot);
  }

  /** 同一步发布状态和进度，避免出现已完成但进度仍未满的瞬时状态。 */
  private setStatus(status: UploadStatus, update: Partial<UploadSnapshot> = {}): void {
    this.status = status;
    this.emit(update);
  }

  /** 继续上传需要独立于上次暂停的信号。 */
  private resetController(): void {
    if (this.abortController.signal.aborted) {
      this.abortController = new AbortController();
    }
  }

  /** 停止所有分片，保留任务供重试。 */
  private fail(error: unknown): void {
    if (error instanceof DOMException && error.name === "AbortError") return;
    this.runner.stop();
    this.abortController.abort();
    this.abortController = new AbortController();
    const message = error instanceof Error ? error.message : "上传失败，请重试";
    this.setStatus(UploadStatus.fail, { speed: 0, error: message, slotRetryAt: undefined });
  }

  /** 只用原任务 ID 重试合并，处理落库成功但响应丢失的情况。 */
  private async complete(): Promise<void> {
    if (this.mergeStarted || !this.uploadId) return;
    this.mergeStarted = true;
    this.setStatus(UploadStatus.merging, { progress: 99, speed: 0 });
    try {
      const file = await mergeChunk(this.uploadId);
      removeUploadSession(this.options.ownerId, this.uploadId);
      this.setStatus(UploadStatus.success, { progress: 100, error: undefined });
      this.options.onFinish?.(file);
    } catch (error) {
      this.mergeStarted = false;
      // 服务端明确缺分片时重新初始化并补传。响应丢失时仍用原 ID 查询完成结果。
      this.retryMerge = !(
        error instanceof ApiRequestError &&
        ["CHUNKS_INCOMPLETE", "UPLOAD_OBJECT_MISSING", "UPLOAD_NOT_FOUND"].includes(
          error.errorCode ?? "",
        )
      );
      this.fail(error);
    }
  }

  /**
   * @returns 无返回值，暂停时保留已确认的分片。
   */
  pause(): void {
    if (this.status !== UploadStatus.uploading) return;
    this.runner.stop();
    this.abortController.abort();
    this.abortController = new AbortController();
    this.setStatus(UploadStatus.paused, { speed: 0 });
  }

  /**
   * 身份变化时只停止本地工作，不向已经变化的账号发送取消请求。
   * @returns 无返回值。
   */
  dispose(): void {
    this.runner.stop();
    this.abortController.abort();
  }

  /**
   * @returns 无返回值，继续未完成的分片。
   */
  resume(): void {
    if (this.status !== UploadStatus.paused) return;
    this.resetController();
    this.setStatus(UploadStatus.uploading, { error: undefined });
    this.runner.start();
  }

  /**
   * @returns 无返回值，按失败阶段重试。
   */
  retry(): void {
    if (this.status !== UploadStatus.fail) return;
    this.runner.stop();
    this.abortController.abort();
    this.abortController = new AbortController();
    this.mergeStarted = false;
    if (this.retryMerge) void this.complete();
    else void this.upload();
  }

  /**
   * @returns 取消已确认后才释放任务名额，失败时保留原上传 ID。
   */
  async cancel(): Promise<void> {
    this.runner.stop();
    this.abortController.abort();
    try {
      if (this.uploadId) {
        await cancelUploadTask(this.uploadId);
        removeUploadSession(this.options.ownerId, this.uploadId);
      }
      this.setStatus(UploadStatus.cancelled, { speed: 0 });
    } catch (error) {
      this.fail(error);
      throw error;
    }
  }

  /**
   * 校验并初始化上传，恢复已有分片后继续传输。
   * @returns 上传初始化流程完成的 Promise。
   */
  async upload(): Promise<void> {
    if (this.status !== UploadStatus.pending && this.status !== UploadStatus.fail) return;
    try {
      this.resetController();
      this.setStatus(UploadStatus.hashing, { progress: 0, error: undefined });
      // 大文件使用抽样哈希，读取量固定且几乎瞬间完成，不把哈希进度映射到进度条，
      // 避免进度 0→10% 跳变后长时间停滞；小文件仍按完整哈希进度平滑推进。
      const hashWeight = getHashProgressWeight(this.options.file.size);
      this.hash ||= await calculateFileHash(
        this.options.file,
        this.abortController.signal,
        (percentage) => {
          if (hashWeight === 0) return;
          this.emit({ progress: Math.round((percentage * hashWeight) / 100) });
        },
      );
      this.abortController.signal.throwIfAborted();
      if (this.options.canInitialize && !this.options.canInitialize(this.hash)) {
        this.setStatus(UploadStatus.pending, { progress: 0, hash: this.hash });
        return;
      }
      this.setStatus(UploadStatus.initializing, { progress: hashWeight, hash: this.hash });
      const task = await initUploadTask({
        fileName: this.options.file.name,
        fileHash: this.hash,
        totalSize: this.options.file.size,
        chunkSize: this.chunkSize,
        totalChunks: this.totalChunks,
        folderId: this.options.folderId,
        mimeType: this.options.file.type,
      });
      this.abortController.signal.throwIfAborted();
      if (task.needUpload === false) {
        removeUploadSessionsByFingerprint(this.options.ownerId, this.hash, this.options.file.size);
        this.setStatus(UploadStatus.success, { progress: 100, slotRetryAt: undefined });
        this.options.onFinish?.(task.file);
        return;
      }
      this.uploadId = task.uploadId;
      saveUploadSession({
        ownerId: this.options.ownerId,
        uploadId: this.uploadId,
        hash: this.hash,
        name: this.options.file.name,
        size: this.options.file.size,
        folderId: this.options.folderId,
        folderName: this.options.folderName,
        chunkSize: this.chunkSize,
        totalChunks: this.totalChunks,
        expiresAt: task.expiresAt,
      });
      this.runner.configure(task.uploadedChunks);
      this.setStatus(UploadStatus.uploading, {
        uploadId: this.uploadId,
        slotRetryAt: undefined,
        progress: this.runner.getProgress(),
        uploadedBytes: this.runner.getUploadedBytes(),
      });
      if (this.runner.isComplete()) {
        await this.complete();
      } else {
        this.runner.start();
      }
    } catch (error) {
      // 只有账号名额不足需要回到队列，限流、配额不足等错误仍由用户确认后重试。
      if (
        error instanceof ApiRequestError &&
        error.status === 429 &&
        error.errorCode === "TOO_MANY_UPLOADS"
      ) {
        this.setStatus(UploadStatus.pending, {
          progress: 0,
          speed: 0,
          slotRetryAt: Date.now() + SLOT_RETRY_DELAY_MS,
        });
        return;
      }
      this.fail(error);
    }
  }
}
