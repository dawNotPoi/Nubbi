import env from "./env";

/** 一兆二进制字节。 */
export const MEBIBYTE = 1024 * 1024;
/** 浏览器与对象存储共同支持的分片大小档位。 */
export const ALLOWED_CHUNK_SIZES = [5, 10, 20].map((size) => size * MEBIBYTE);

/** 文件上传的大小、配额、并发和有效期策略。 */
export const fileUploadPolicy = {
  maxFileBytes: env.FILE_UPLOAD_MAX_FILE_BYTES,
  userQuotaBytes: env.FILE_UPLOAD_USER_QUOTA_BYTES,
  maxActiveTasks: env.FILE_UPLOAD_MAX_ACTIVE_TASKS,
  taskTtlMs: env.FILE_UPLOAD_TASK_TTL_HOURS * 60 * 60 * 1000,
} as const;
