import HashWorker from "./hashWorker?worker";

type HashWorkerMessage = {
  percentage?: number;
  hash?: string;
  error?: string;
};

/**
 * 在独立线程计算文件摘要，中断时释放对应线程。
 * @param file 待上传的文件。
 * @param signal 本次计算的中断信号。
 * @param onProgress 摘要计算进度回调。
 * @returns 服务端识别文件所需的摘要。
 */
export const calculateFileHash = (
  file: File,
  signal: AbortSignal,
  onProgress: (percentage: number) => void,
): Promise<string> =>
  new Promise<string>((resolve, reject) => {
    const worker = new HashWorker();
    /**
     * 停止摘要线程并通知调用方本次任务已取消。
     * @returns 无返回值。
     */
    const abort = () => {
      worker.terminate();
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", abort, { once: true });

    worker.onmessage = (event: MessageEvent<HashWorkerMessage>) => {
      const { data } = event;
      if (typeof data?.percentage === "number") onProgress(data.percentage);
      if (data?.error) {
        signal.removeEventListener("abort", abort);
        worker.terminate();
        reject(new Error(data.error));
      } else if (data?.hash) {
        signal.removeEventListener("abort", abort);
        worker.terminate();
        resolve(data.hash);
      }
    };
    worker.onerror = (event) => {
      signal.removeEventListener("abort", abort);
      worker.terminate();
      reject(new Error(event.message || "文件 hash 计算失败"));
    };
    worker.postMessage(file);
  });
