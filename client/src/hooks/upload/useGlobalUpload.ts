import type { AuthSession } from "@/lib/auth/auth-client";
import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { queryClient } from "@/utils/queryClient";
import { fileDirectoryQueryKey, fileStatsQueryKey } from "@/api/file";
import {
  type UploadTask,
  uploadTaskAtomFamily,
  uploadTasksAtom,
} from "@/store/atom/FileAtom";
import { Uploader, UploadStatus } from "@/utils/file";
import { toast } from "@/components/ui/toast";
import { useSetAtom, useStore } from "jotai";
import { v4 as uuidv4 } from "uuid";

const MAX_FILE_BYTES =
  Number(import.meta.env.VITE_FILE_UPLOAD_MAX_BYTES) || 10 * 1024 ** 3;
const MAX_ACTIVE_TASKS = 5;

/**
 * 创建全局上传任务，并在服务端用量变化后刷新文件页缓存。
 * @returns 单文件及批量上传入口。
 */
export const useGlobalUpload = () => {
  const setUploadTasks = useSetAtom(uploadTasksAtom);
  const store = useStore();

  const removeRestoredPlaceholder = (file: File, authSession: AuthSession) => {
    const ids = store.get(uploadTasksAtom);
    let restoredTarget: { matched: boolean; folderId?: string; folderName?: string } =
      {
        matched: false,
      };
    ids.forEach((id) => {
      const task = store.get(uploadTaskAtomFamily(id));
      if (
        task?.status === UploadStatus.needsFile &&
        task.ownerId === authSession.user.id &&
        task.sessionId === authSession.session.id &&
        task.name === file.name &&
        task.size === file.size
      ) {
        if (!restoredTarget.matched) {
          restoredTarget = {
            matched: true,
            folderId: task.folderId,
            folderName: task.folderName,
          };
        }
        store.set(uploadTasksAtom, (items) =>
          items.filter((item) => item !== id),
        );
        uploadTaskAtomFamily.remove(id);
      }
    });
    return restoredTarget;
  };

  const createUploadTask = (
    file: File,
    folderId?: string,
    folderName?: string,
  ) => {
    const authSession = requireSession();
    if (!file || file.size === 0) {
      toast.warning("文件为空，无法上传");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.warning("单个文件不能超过 10GB");
      return;
    }

    const restoredTarget = removeRestoredPlaceholder(file, authSession);
    const targetFolderId = restoredTarget.matched
      ? restoredTarget.folderId
      : folderId;
    const targetFolderName = restoredTarget.matched
      ? restoredTarget.folderName
      : folderName;
    const hasDuplicate = store.get(uploadTasksAtom).some((id) => {
      const task = store.get(uploadTaskAtomFamily(id));
      return Boolean(
        task &&
          task.name === file.name &&
          task.size === file.size &&
          ![UploadStatus.success, UploadStatus.cancelled].includes(task.status),
      );
    });
    if (hasDuplicate) {
      toast.info("该文件已在上传队列中");
      return;
    }

    const taskId = uuidv4();
    const task: UploadTask = {
      ownerId: authSession.user.id,
      sessionId: authSession.session.id,
      id: taskId,
      name: file.name,
      size: file.size,
      folderId: targetFolderId,
      folderName: targetFolderName,
      progress: 0,
      speed: 0,
      status: UploadStatus.pending,
      instance: null,
    };
    store.set(uploadTaskAtomFamily(taskId), task);
    setUploadTasks((ids) => [taskId, ...ids]);

    const instance = new Uploader({
      file,
      ownerId: authSession.user.id,
      folderId: targetFolderId,
      folderName: targetFolderName,
      /**
       * 同步任务快照，在初始化确认预留后刷新用量。
       * @param snapshot 上传器发布的最新状态。
       * @returns 无返回值。
       */
      onChange: (snapshot) => {
        if (!isCurrentSession(authSession)) return;
        // 只有服务端初始化成功才形成预留；分片进度通知不重复请求用量。
        const previous = store.get(uploadTaskAtomFamily(taskId));
        if (
          previous?.status === UploadStatus.initializing &&
          snapshot.status === UploadStatus.uploading &&
          snapshot.uploadId
        ) {
          void queryClient.invalidateQueries({
            queryKey: fileStatsQueryKey(authSession.user.id),
          });
        }
        store.set(uploadTaskAtomFamily(taskId), (previous) =>
          previous ? { ...previous, ...snapshot } : null,
        );
      },
      onFinish: () => {
        if (!isCurrentSession(authSession)) return;
        void queryClient.invalidateQueries({
          queryKey: fileDirectoryQueryKey(authSession.user.id, targetFolderId),
        });
        void queryClient.invalidateQueries({
          queryKey: fileStatsQueryKey(authSession.user.id),
        });
        toast.success(`${file.name} 上传完成`);
      },
    });
    store.set(uploadTaskAtomFamily(taskId), (previous) =>
      previous ? { ...previous, instance } : null,
    );
    void instance.upload();
  };

  const createUploadTasks = (
    files: File[],
    folderId?: string,
    folderName?: string,
  ) => {
    const currentTasks = store
      .get(uploadTasksAtom)
      .map((id) => store.get(uploadTaskAtomFamily(id)))
      .filter((task): task is UploadTask => Boolean(task));
    const unfinished = currentTasks.filter((task) => {
      return Boolean(
        ![UploadStatus.success, UploadStatus.cancelled].includes(task.status),
      );
    }).length;
    const resumable = files.filter((file) =>
      currentTasks.some(
        (task) =>
          task.status === UploadStatus.needsFile &&
          task.name === file.name &&
          task.size === file.size,
      ),
    ).length;
    const available = Math.max(
      0,
      MAX_ACTIVE_TASKS - unfinished + resumable,
    );
    files.slice(0, available).forEach((file) =>
      createUploadTask(file, folderId, folderName),
    );
    if (files.length > available) {
      toast.warning(`最多保留 ${MAX_ACTIVE_TASKS} 个未完成上传任务`);
    }
  };

  return { createUploadTask, createUploadTasks };
};
