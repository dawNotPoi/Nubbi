import { ApiRequestError } from "@/api/request";

const RETRY_DELAYS = [1000, 2000, 4000];
const REQUEST_TIMEOUT_MS = 5 * 60 * 1000;

/**
 * 等待下一次尝试，任务取消时及时结束等待。
 * @param duration 退避时间，单位为毫秒。
 * @param signal 当前任务的中断信号。
 * @returns 等待完成后继续，取消时拒绝。
 */
const abortableDelay = (duration: number, signal: AbortSignal): Promise<void> =>
  new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(resolve, duration);
    signal.addEventListener(
      "abort",
      () => {
        window.clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });

/** 区分暂时的网络或服务故障与不应自动重试的错误。 */
const isRetryable = (error: unknown): boolean => {
  if (error instanceof ApiRequestError) {
    return [408, 429].includes(error.status) || error.status >= 500;
  }
  return error instanceof TypeError;
};

/**
 * 隔离单次尝试的超时，并将外部取消同步给本次操作。
 * @param operation 本次上传尝试。
 * @param outerSignal 整个上传任务的中断信号。
 * @returns 当前尝试的执行结果。
 */
const runWithTimeout = async <T>(
  operation: (signal: AbortSignal) => Promise<T>,
  outerSignal: AbortSignal,
): Promise<T> => {
  const controller = new AbortController();
  let timedOut = false;
  /** 将整个任务的取消传给当前尝试。 */
  const abort = () => controller.abort();
  outerSignal.addEventListener("abort", abort, { once: true });
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  try {
    return await operation(controller.signal);
  } catch (error) {
    if (timedOut) {
      throw new ApiRequestError("分片上传超时", 408, "UPLOAD_TIMEOUT");
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
    outerSignal.removeEventListener("abort", abort);
  }
};

/**
 * 为单次上传尝试设置超时，只重试可恢复的失败。
 * @param operation 接收本次尝试中断信号的上传操作。
 * @param signal 整个上传任务的中断信号。
 * @returns 首次成功的操作结果，重试耗尽时抛出错误。
 */
export const uploadWithRetry = async <T>(
  operation: (signal: AbortSignal) => Promise<T>,
  signal: AbortSignal,
): Promise<T> => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await runWithTimeout(operation, signal);
    } catch (error) {
      if (signal.aborted || attempt >= RETRY_DELAYS.length || !isRetryable(error)) {
        throw error;
      }
      const jitter = Math.round(Math.random() * 250);
      await abortableDelay(RETRY_DELAYS[attempt] + jitter, signal);
    }
  }
};
