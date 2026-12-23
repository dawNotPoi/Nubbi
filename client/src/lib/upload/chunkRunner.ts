import { uploadChunk } from "@/api/fileUpload";
import { ChunkStatus } from "./model";
import { uploadPool } from "./pool";
import { uploadWithRetry } from "./retry";
import { getUploadProgress } from "./progress";

type Chunk = { index: number; blob: Blob; status: ChunkStatus };
const PER_FILE_CONCURRENCY = 3;

/** 根据服务端已确认的分片调度剩余上传，跟踪并发和中断。 */
export class ChunkUploadRunner {
  private chunks: Chunk[] = [];
  private generation = 0;
  private confirmedBytes = 0;
  private startedAt = 0;

  /**
   * 为一个上传文件建立分片调度器，任务状态由所属上传实例管理。
   * @param options 文件分片规格、任务状态读取和进度回调。
   */
  constructor(
    private readonly options: {
      file: File;
      chunkSize: number;
      totalChunks: number;
      getUploadId: () => string;
      getSignal: () => AbortSignal;
      canRun: () => boolean;
      onProgress: (progress: number, speed: number) => void;
      onError: (error: unknown) => void;
      onComplete: () => void;
    },
  ) {}

  /**
   * 按服务器确认的分片序号初始化进度，避免续传重复上传。
   * @param uploadedChunks 已经成功写入的分片序号。
   * @returns 无返回值。
   */
  configure(uploadedChunks: number[]): void {
    const uploaded = new Set(uploadedChunks);
    this.chunks = Array.from({ length: this.options.totalChunks }, (_, index) => ({
      index,
      blob: this.options.file.slice(
        index * this.options.chunkSize,
        Math.min((index + 1) * this.options.chunkSize, this.options.file.size),
      ),
      status: uploaded.has(index) ? ChunkStatus.success : ChunkStatus.pending,
    }));
  }

  /**
   * 在请求合并前确认所有分片均已成功。
   * @returns 是否已具备合并条件。
   */
  isComplete(): boolean {
    return this.chunks.every((chunk) => chunk.status === ChunkStatus.success);
  }

  /**
   * 使正在执行的旧调度失效，并让未确认的分片重新排队。
   * @returns 无返回值。
   */
  stop(): void {
    this.generation++;
    this.chunks.forEach((chunk) => {
      if (chunk.status === ChunkStatus.uploading) chunk.status = ChunkStatus.pending;
    });
  }

  /**
   * 启动本轮并发上传，仅在当前轮次全部完成后通知合并。
   * @returns 无返回值。
   */
  start(): void {
    const generation = ++this.generation;
    this.startedAt = performance.now();
    this.confirmedBytes = 0;
    void Promise.all(
      Array.from({ length: PER_FILE_CONCURRENCY }, () => this.workerLoop(generation)),
    ).then(() => {
      if (generation === this.generation && this.options.canRun() && this.isComplete()) {
        this.options.onComplete();
      }
    });
  }

  /**
   * 读取已确认分片进度，初始化续传时立即恢复到服务端已有进度。
   * @returns 分片阶段的展示百分比。
   */
  getProgress(): number {
    const completed = this.chunks.filter((item) => item.status === ChunkStatus.success).length;
    return getUploadProgress(this.options.file.size, completed, this.options.totalChunks);
  }

  /**
   * @returns 已由存储端确认的字节数，包含续传分片，不把校验进度算作已传数据。
   */
  getUploadedBytes(): number {
    return this.chunks.reduce(
      (bytes, chunk) => bytes + (chunk.status === ChunkStatus.success ? chunk.blob.size : 0),
      0,
    );
  }

  /**
   * 仅在分片确认成功后推进进度，速度按本轮实际上传量计算。
   * @param chunk 刚完成的分片。
   * @returns 无返回值。
   */
  private reportProgress(chunk: Chunk): void {
    this.confirmedBytes += chunk.blob.size;
    const elapsed = Math.max((performance.now() - this.startedAt) / 1000, 0.001);
    this.options.onProgress(this.getProgress(), this.confirmedBytes / elapsed);
  }

  /** 暂停后旧请求的回调不得更新新一轮分片进度或失败状态。 */
  private async uploadOne(chunk: Chunk, generation: number): Promise<void> {
    chunk.status = ChunkStatus.uploading;
    await uploadPool.acquire();
    try {
      if (generation !== this.generation || !this.options.canRun()) return;
      const formData = new FormData();
      formData.append("chunk", chunk.blob);
      formData.append("chunkIndex", String(chunk.index));
      formData.append("uploadId", this.options.getUploadId());
      await uploadWithRetry((signal) => uploadChunk(formData, signal), this.options.getSignal());
      if (generation !== this.generation) return;
      chunk.status = ChunkStatus.success;
      this.reportProgress(chunk);
    } catch (error) {
      if (generation !== this.generation) return;
      chunk.status = ChunkStatus.pending;
      this.options.onError(error);
    } finally {
      uploadPool.release();
    }
  }

  /**
   * 持续领取待传分片，暂停或换轮后停止领取。
   * @param generation 本轮上传的调度序号。
   * @returns 当前并发通道不再有待处理任务时结束。
   */
  private async workerLoop(generation: number): Promise<void> {
    while (generation === this.generation && this.options.canRun()) {
      const chunk = this.chunks.find((item) => item.status === ChunkStatus.pending);
      if (!chunk) return;
      await this.uploadOne(chunk, generation);
    }
  }
}
