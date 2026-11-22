import logger from "@/common/logger";
import { StorageCleanupTask } from "@/models/storageCleanupTask";
import { deleteUnreferencedObject } from "./fileObjectCleanup";
import type { ObjectLocation } from "./fileObjectStorage";
import { withFileFolderStructureLock } from "./fileManagement/structureLock";

/** 只提取对象定位，排除同一对象的重复文件记录。 */
const uniqueObjects = (objects: ObjectLocation[]): ObjectLocation[] => {
  const locations = new Map<string, ObjectLocation>();
  for (const { bucket, objectKey } of objects) {
    locations.set(JSON.stringify([bucket, objectKey]), { bucket, objectKey });
  }
  return [...locations.values()];
};

/** 分批并发执行任务，控制并发量避免瞬时压力过大 */
const runInBatches = async <T>(
  items: T[],
  batchSize: number,
  task: (item: T) => Promise<void>,
) => {
  for (let index = 0; index < items.length; index += batchSize) {
    await Promise.all(items.slice(index, index + batchSize).map(task));
  }
};

/**
 * 在删除数据库引用前持久化清理意图。
 * @param ownerId 文件所属账号。
 * @param objects 即将解除引用的对象。
 * @returns 所有清理任务均已入队。
 */
export const enqueueStorageCleanup = async (
  ownerId: string,
  objects: ObjectLocation[],
): Promise<void> => {
  const locations = uniqueObjects(objects);
  if (!locations.length) return;
  await StorageCleanupTask.bulkWrite(locations.map((location) => ({
    updateOne: {
      filter: { ownerId, ...location },
      update: { $setOnInsert: { ownerId, ...location, attempts: 0 } },
      upsert: true,
    },
  })));
};

/**
 * 在调用方持有账号结构锁时检查全部引用，可安全重复删除已不存在的对象。
 * @param ownerId 已锁定的账号。
 * @param objects 本次清理的对象，省略时处理该账号所有任务。
 * @returns 已检查任务，存储故障留队重试。
 */
export const processStorageCleanupUnlocked = async (
  ownerId: string,
  objects?: ObjectLocation[],
): Promise<void> => {
  const locations = objects ? uniqueObjects(objects) : undefined;
  if (locations && !locations.length) return;
  const tasks = await StorageCleanupTask.find({
    ownerId,
    ...(locations ? { $or: locations } : {}),
  });
  await runInBatches(tasks, 8, async (task) => {
    const location = { bucket: task.bucket, objectKey: task.objectKey };
    try {
      await deleteUnreferencedObject(location);
      await task.deleteOne();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await StorageCleanupTask.updateOne(
        { _id: task._id },
        { $inc: { attempts: 1 }, $set: { lastError: message } },
      ).catch(() => undefined);
      logger.warn("文件对象清理失败，将由后台任务重试", {
        ...location,
        error,
      });
    }
  });
};

/**
 * 与同一账号的秒传和最终落库互斥地回收对象。
 * @param ownerId 文件所属账号。
 * @param objects 需要检查的对象。
 * @returns 清理尝试完成。
 */
export const processStorageCleanup = (
  ownerId: string,
  objects?: ObjectLocation[],
): Promise<void> => withFileFolderStructureLock(ownerId, () =>
  processStorageCleanupUnlocked(ownerId, objects),
);

let maintenanceStarted = false;

/** 扫描有待回收对象的账号。@returns 本轮清理完成。 */
export const runStorageCleanupQueue = async (): Promise<void> => {
  const ownerIds = await StorageCleanupTask.distinct("ownerId");
  await runInBatches(ownerIds, 4, async (ownerId) => {
    await processStorageCleanup(ownerId).catch((error) => {
      logger.warn("物理文件清理队列执行失败", { ownerId, error });
    });
  });
};

/** 服务启动时处理积压任务，再按小时重试。@returns 无返回值。 */
export const startStorageCleanupMaintenance = (): void => {
  if (maintenanceStarted) return;
  maintenanceStarted = true;
  const run = () => void runStorageCleanupQueue().catch((error) => {
    logger.error("物理文件清理队列启动失败", { error });
  });
  run();
  const timer = setInterval(run, 60 * 60 * 1000);
  timer.unref();
};
