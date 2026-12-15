import logger from "@/common/logger";
import { File } from "@/models/file/file";
import { UploadTask } from "@/models/file/uploadTask";
import { withFileFolderStructureLock } from "@/services/fileManagement/structureLock";
import { cleanupExpiredUploadTaskUnlocked } from "./expiredTask";
import {
  FILE_UPLOAD_INDEX_KEYS,
  FILE_UPLOAD_INDEX_OPTIONS,
  UPLOAD_EXPIRY_INDEX_KEYS,
  UPLOAD_EXPIRY_INDEX_OPTIONS,
} from "./indexSpecs";

let preparePromise: Promise<void> | null = null;
let maintenancePromise: Promise<void> | null = null;

/** 只创建本版本业务需要的索引；过期任务须待远端资源回收后才能从数据库删除。 */
const ensureIndexes = async (): Promise<void> => {
  await Promise.all([
    UploadTask.collection.createIndex(
      { ownerId: 1, fileHash: 1, totalSize: 1 },
      { unique: true },
    ),
    UploadTask.collection.createIndex(
      UPLOAD_EXPIRY_INDEX_KEYS,
      UPLOAD_EXPIRY_INDEX_OPTIONS,
    ),
    File.collection.createIndex({ ownerId: 1, hash: 1, size: 1, status: 1 }),
    File.collection.createIndex(
      FILE_UPLOAD_INDEX_KEYS,
      FILE_UPLOAD_INDEX_OPTIONS,
    ),
  ]);
};

/**
 * 保证任务唯一性、幂等落库和扫描索引已经就绪。
 * @returns 所需索引创建完成。
 */
export const prepareFileUploadInfrastructure = (): Promise<void> => {
  preparePromise ??= ensureIndexes().catch((error) => {
    preparePromise = null;
    throw error;
  });
  return preparePromise;
};

/**
 * 按用户目录锁回收过期任务。清理失败保留远端定位，由下次扫描重试。
 * @returns 本次扫描完成。
 */
export const cleanupExpiredUploads = async (): Promise<void> => {
  await prepareFileUploadInfrastructure();
  const now = new Date();
  const expired = UploadTask.find({ expiresAt: { $lte: now } })
    .select("ownerId")
    .lean()
    .cursor();
  for await (const task of expired) {
    await withFileFolderStructureLock(task.ownerId, () =>
      cleanupExpiredUploadTaskUnlocked(task.ownerId, String(task._id), now),
    ).catch((error) => {
      logger.warn("过期上传清理失败，将在下次维护时重试", {
        uploadId: String(task._id),
        error,
      });
    });
  }
};

/** 启动时先扫描一次，之后每小时回收过期对象和分片会话。 */
const runFileUploadMaintenance = async (): Promise<void> => {
  const cleanup = (): Promise<void> =>
    cleanupExpiredUploads().catch((error) => {
      logger.error("过期上传任务扫描失败", { error });
    });
  await cleanup();
  const timer = setInterval(
    () => {
      void cleanup();
    },
    60 * 60 * 1000,
  );
  timer.unref();
};

/**
 * 同一服务进程只启动一次上传维护。
 * @returns 首轮扫描和维护调度已就绪。
 */
export const startFileUploadMaintenance = (): Promise<void> => {
  maintenancePromise ??= runFileUploadMaintenance();
  return maintenancePromise;
};
