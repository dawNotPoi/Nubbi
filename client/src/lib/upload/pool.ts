const MAX_GLOBAL_CHUNKS = 6;

let availableSlots = MAX_GLOBAL_CHUNKS;
const waiters: Array<() => void> = [];

/** 限制所有文件同时上传的分片数，空出名额时优先唤醒最早等待的任务。 */
export const uploadPool = {
  /**
   * 申请分片传输名额，达到并发上限时排队。
   * @returns 获得名额时完成。
   */
  acquire: async (): Promise<void> => {
    if (availableSlots > 0) {
      availableSlots--;
      return;
    }
    await new Promise<void>((resolve) => waiters.push(resolve));
  },
  /**
   * 优先把名额直接给下一位等待者，避免新任务插队。
   * @returns 无返回值。
   */
  release: (): void => {
    const next = waiters.shift();
    if (next) next();
    else availableSlots++;
  },
};
