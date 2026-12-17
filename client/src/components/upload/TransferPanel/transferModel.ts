import { atom } from "jotai";
import { formatFileSize } from "@/lib/file/presentation";
import { UPLOAD_STATUS_LABEL, UploadStatus } from "@/lib/upload/model";
import {
  uploadTaskAtomFamily,
  uploadTasksAtom,
  type UploadTask,
} from "@/store/atom/uploadTaskAtom";

/** 按文件大小加权汇总未完成任务，任务顺序不随每次进度更新而改变。 */
export const transferSummaryAtom = atom((get) => {
  const pending: UploadTask[] = [];
  const done: UploadTask[] = [];
  let bytes = 0;
  let weighted = 0;
  let failed = 0;
  let queued = 0;
  let paused = 0;
  let missing = 0;
  for (const id of get(uploadTasksAtom)) {
    const task = get(uploadTaskAtomFamily(id));
    if (!task || task.status === UploadStatus.cancelled) continue;
    if (task.status === UploadStatus.success) {
      done.push(task);
      continue;
    }
    pending.push(task);
    bytes += task.size;
    weighted += task.size * task.progress;
    if (task.status === UploadStatus.fail) failed++;
    if (task.status === UploadStatus.pending) queued++;
    if (task.status === UploadStatus.paused) paused++;
    if (task.status === UploadStatus.needsFile) missing++;
  }
  const running = pending.length - failed - queued - paused - missing;
  const progress = bytes ? Math.floor(weighted / bytes) : 0;
  const hints = [
    running && running + " 项上传中",
    failed && failed + " 项失败",
    missing && missing + " 项待重选",
    paused && paused + " 项已暂停",
    queued && queued + " 项排队中",
  ].filter(Boolean);
  const summary = [...hints, done.length && done.length + " 项已完成"].filter(Boolean).join("，");
  return {
    pending,
    done,
    running,
    failed: failed + missing,
    progress,
    summary: summary || "暂无上传任务",
    status: hints.slice(0, 2).join(" · ") || "全部完成",
  };
});

/**
 * 上传量与速率只来自已确认的分片。校验和初始化过程单独描述。
 * @param task 单项上传状态。
 * @returns 传输用量、状态及可估算时的剩余时间。
 */
export function transferDetails(task: UploadTask): {
  amount: string;
  total: string;
  rate: string;
  eta: string;
} {
  const uploaded = task.uploadedBytes ?? 0;
  const amount = formatFileSize(uploaded);
  const total = formatFileSize(task.size);
  const active = !task.cancelling && task.status === UploadStatus.uploading && task.speed > 0;
  const seconds = active ? Math.ceil((task.size - uploaded) / task.speed) : 0;
  const eta = seconds >= 60 ? Math.ceil(seconds / 60) + " 分钟" : seconds + " 秒";
  const rate = active
    ? formatFileSize(task.speed) + "/s"
    : task.cancelling
      ? "正在取消"
      : UPLOAD_STATUS_LABEL[task.status];
  return { amount, total, rate, eta: seconds > 0 ? " · 约剩 " + eta : "" };
}
