import { fileDirectoryQueryKey, fileRecentQueryKey, fileStatsQueryKey } from "@/api/file";
import { toast } from "@/components/ui/toast";
import type { AuthSession } from "@/lib/auth/auth-client";
import { authNavigationSignal, isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import { calculateFileHash } from "@/lib/upload/hash";
import { hasActiveFingerprint } from "@/lib/upload/queue";
import {
  type UploadTask,
  uploadTaskAtomFamily,
  uploadTasksAtom,
} from "@/store/atom/uploadTaskAtom";
import { formatFileSize } from "@/lib/file/presentation";
import { Uploader } from "@/lib/upload/Uploader";
import { UploadStatus } from "@/lib/upload/model";
import { queryClient } from "@/utils/queryClient";
import { useStore } from "jotai";
import { v4 as uuidv4 } from "uuid";

const MAX_FILE_BYTES = Number(import.meta.env.VITE_FILE_UPLOAD_MAX_BYTES) || 10 * 1024 ** 3;
const THUMBNAIL_LIMIT = 8 * 1024 ** 2;
const BITMAP = /^image\/(jpeg|png|gif|webp|avif|bmp)$/i;

/** 文件选择器、拖放和重选共用入队入口，返回实际新增或恢复的任务数量。 */
type AddFiles = (
  files: File[],
  folderId?: string,
  folderName?: string,
  restoreId?: string,
) => Promise<number>;

/** 对不符合服务端约束的本地文件，在分配任务前给出反馈。 */
const validateFile = (file: File): boolean => {
  if (!file.size) toast.warning("文件为空，无法上传");
  else if (file.size > MAX_FILE_BYTES)
    toast.warning("单个文件不能超过 " + formatFileSize(MAX_FILE_BYTES, "limit"));
  else if (!file.name.trim() || file.name.trim().length > 255 || /[\\/\0]/.test(file.name)) {
    toast.warning("文件名称无效，请修改后重新选择");
  } else return true;
  return false;
};

/**
 * 将文件交给全局调度器，页面切换和浮层收起不影响队列。
 * @returns 普通文件入队入口，可指定待恢复任务来严格校验原件。
 */
export const useGlobalUpload = (): { createUploadTasks: AddFiles } => {
  const store = useStore();

  /** 读取本次会话任务的实时快照，异步校验返回后不使用旧的占位项。 */
  const readTasks = (): UploadTask[] =>
    store
      .get(uploadTasksAtom)
      .map((id) => store.get(uploadTaskAtomFamily(id)))
      .filter((task): task is UploadTask => Boolean(task));

  /**
   * 在原位置替换已验证的恢复任务，普通任务则追加到队尾。
   * @param session 创建任务时的登录会话。
   * @param file 用户选择的文件。
   * @param task 目标目录、可选的恢复信息和初始状态。
   * @returns 无返回值。
   */
  const enqueue = (session: AuthSession, file: File, task: UploadTask): void => {
    const { id, folderId, folderName, ownerId, hash, uploadId } = task;
    const taskAtom = uploadTaskAtomFamily(id);
    /** 初始化成功或完成后重新计算空间预留。 */
    const refreshStats = (): void => {
      void queryClient.invalidateQueries({ queryKey: fileStatsQueryKey(ownerId) });
    };
    const instance = new Uploader({
      file,
      ownerId,
      folderId,
      folderName,
      hash,
      uploadId,
      canInitialize: (fingerprint) =>
        isCurrentSession(session) && !hasActiveFingerprint(readTasks(), id, fingerprint, file.size),
      onChange: (snapshot) => {
        if (!isCurrentSession(session)) return;
        const previous = store.get(taskAtom);
        if (!previous) return;
        if (
          previous.status === UploadStatus.initializing &&
          snapshot.status === UploadStatus.uploading
        ) {
          refreshStats();
        }
        store.set(taskAtom, { ...previous, ...snapshot });
      },
      onFinish: (saved) => {
        if (!isCurrentSession(session)) return;
        const name = saved?.name ?? file.name;
        // 历史记录只保留缩略图所需的小图，释放分片和原始大文件。
        store.set(taskAtom, (previous) =>
          previous ? { ...previous, name, instance: null } : null,
        );
        void queryClient.invalidateQueries({ queryKey: fileDirectoryQueryKey(ownerId, folderId) });
        void queryClient.invalidateQueries({ queryKey: fileRecentQueryKey(ownerId) });
        refreshStats();
        toast.success(name + " 上传完成");
      },
    });
    const thumbnail = file.size <= THUMBNAIL_LIMIT && BITMAP.test(file.type) ? file : undefined;
    store.set(taskAtom, {
      ...task,
      instance,
      thumbnail,
      status: UploadStatus.pending,
      error: undefined,
    });
    if (!uploadId) store.set(uploadTasksAtom, (ids) => [...ids, id]);
  };

  /**
   * 同名同大小仅是续传候选，指纹相同才能接管已有分片和原目录。
   * @param files 本次选择的文件。
   * @param folderId 新任务的目标目录，省略时为根目录。
   * @param folderName 任务面板中展示的目录名。
   * @param restoreId 指定重选的原任务。
   * @returns 当前会话实际加入队列的文件数，跳过未通过校验的文件。
   */
  const createUploadTasks: AddFiles = async (files, folderId, folderName, restoreId) => {
    const session = requireSession();
    const ownerId = session.user.id;
    const sessionId = session.session.id;
    let accepted = 0;
    /** 只匹配当前登录会话中未取消的待重选任务。 */
    const candidates = (file: File): UploadTask[] =>
      readTasks().filter(
        (task) =>
          task.ownerId === ownerId &&
          task.sessionId === sessionId &&
          !task.cancelling &&
          task.status === UploadStatus.needsFile &&
          (!restoreId || restoreId === task.id) &&
          task.name === file.name &&
          task.size === file.size,
      );
    for (const file of files) {
      if (!validateFile(file)) continue;
      let hash: string | undefined;
      if (candidates(file).length) {
        try {
          hash = await calculateFileHash(file, authNavigationSignal, () => undefined);
        } catch {
          if (!isCurrentSession(session)) return 0;
          toast.error("无法校验原文件，请重新选择");
          continue;
        }
        if (!isCurrentSession(session)) return 0;
        const restored = candidates(file).find((task) => task.hash === hash);
        if (restored) {
          enqueue(session, file, restored);
          accepted += 1;
          continue;
        }
      }
      if (restoreId) {
        toast.warning("文件与原任务不一致，请重新选择原文件");
        return accepted;
      }
      enqueue(session, file, {
        ownerId,
        sessionId,
        id: uuidv4(),
        name: file.name,
        size: file.size,
        folderId,
        folderName,
        hash,
        progress: 0,
        speed: 0,
        status: UploadStatus.pending,
        instance: null,
      });
      accepted += 1;
    }
    return accepted;
  };

  return { createUploadTasks };
};
