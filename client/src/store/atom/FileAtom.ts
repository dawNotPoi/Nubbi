import { atom } from "jotai";
import { atomFamily } from "jotai-family";
import { isActiveUploadStatus, isFinishedUpload, type UploadSnapshot } from "@/lib/upload/model";
import { getNextUploadId } from "@/lib/upload/queue";
import type { Uploader } from "@/lib/upload/Uploader";

/** 文件上传任务状态描述 */
export interface UploadTask extends UploadSnapshot {
  ownerId: string;
  sessionId: string;
  id: string;
  name: string;
  size: number;
  folderId?: string;
  folderName?: string;
  thumbnail?: File;
  cancelling?: boolean;
  instance: Uploader | null;
}

/** 所有上传任务的 ID 列表，任务详情按 ID 存储在 atomFamily 中 */
export const uploadTasksAtom = atom<string[]>([]);

/** 按任务 ID 存取单个上传任务详情 */
export const uploadTaskAtomFamily = atomFamily((id: string) => {
  void id;
  return atom<UploadTask | null>(null);
});

/** 只订阅队首任务。其他任务的进度刷新不应重置队首的名额等待时间。 */
export const nextUploadTaskAtom = atom((get) => {
  const id = getNextUploadId(get(uploadTasksAtom).map((key) => get(uploadTaskAtomFamily(key))));
  return id ? get(uploadTaskAtomFamily(id)) : null;
});

/** 是否存在进行中的上传任务 */
export const hasActiveUploadAtom = atom((get) =>
  get(uploadTasksAtom).some((id) => {
    const task = get(uploadTaskAtomFamily(id));
    return Boolean(task && isActiveUploadStatus(task.status));
  }),
);

/** 进行中的上传任务数量 */
export const activeUploadCountAtom = atom((get) =>
  get(uploadTasksAtom).reduce((count, id) => {
    const task = get(uploadTaskAtomFamily(id));
    return count + (task && !isFinishedUpload(task.status) ? 1 : 0);
  }, 0),
);

/** 已完成（成功或取消）的上传任务数量 */
export const finishedUploadCountAtom = atom((get) =>
  get(uploadTasksAtom).reduce((count, id) => {
    const task = get(uploadTaskAtomFamily(id));
    const finished = task && isFinishedUpload(task.status);
    return count + (finished ? 1 : 0);
  }, 0),
);
