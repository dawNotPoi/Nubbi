import { isFinishedUpload, UploadStatus } from "./model";

const MAX_ACTIVE_TASKS = 5;

/** 调度只读取元数据，避免持有文件或上传器。 */
interface QueueEntry {
  id: string;
  status: UploadStatus;
  hash?: string;
  slotRetryAt?: number;
  uploadId?: string;
  size: number;
  cancelling?: boolean;
}

/**
 * 同一指纹的上传任务在服务端共享分片会话，必须等前一次结束才能再次初始化。
 * @param tasks 当前会话队列。
 * @param id 发起校验的任务。
 * @param hash 文件指纹。
 * @param size 文件大小。
 * @returns 是否已有其他任务占用这次传输。
 */
export const hasActiveFingerprint = (
  tasks: (QueueEntry | null)[],
  id: string,
  hash: string,
  size: number,
): boolean =>
  tasks.some(
    (task) =>
      task &&
      task.id !== id &&
      task.status !== UploadStatus.pending &&
      !isFinishedUpload(task.status) &&
      task.size === size &&
      task.hash === hash,
  );

/**
 * 暂停、失败和等待选择原件的任务仍可能持有服务端预留。仅在确认释放后补位。
 * @param tasks 按选择先后排列的任务。
 * @returns 首个有空位且无指纹冲突的任务 ID。
 */
export const getNextUploadId = (tasks: (QueueEntry | null)[]): string | null => {
  const running = tasks.filter(
    (task) => task && task.status !== UploadStatus.pending && !isFinishedUpload(task.status),
  );
  if (running.length >= MAX_ACTIVE_TASKS) return null;
  // 重选的原件沿用已占用的服务端名额，不能被尚未初始化的普通任务抢占。
  const restored = tasks.find(
    (task) =>
      task?.uploadId &&
      task.status === UploadStatus.pending &&
      !task.cancelling &&
      (!task.hash || !hasActiveFingerprint(running, task.id, task.hash, task.size)),
  );
  if (restored) return restored.id;
  // 其他窗口占满名额时仅让队首探测，等初始化结果返回再调度下一项。
  if (running.some((task) => task?.slotRetryAt && task.status === UploadStatus.initializing))
    return null;
  for (const task of tasks) {
    if (!task || task.status !== UploadStatus.pending || task.cancelling) continue;
    if (!task.hash || !hasActiveFingerprint(running, task.id, task.hash, task.size)) return task.id;
  }
  return null;
};
