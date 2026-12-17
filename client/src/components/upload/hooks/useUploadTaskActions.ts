import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { cancelUploadTask } from "@/api/fileUpload";
import { fileStatsQueryKey } from "@/api/file";
import { queryClient } from "@/utils/queryClient";
import { removeUploadSession } from "@/lib/upload/session";
import { uploadTaskAtomFamily, uploadTasksAtom } from "@/store/atom/uploadTaskAtom";
import { canCancelUpload, isFinishedUpload } from "@/lib/upload/model";
import { toast } from "@/components/ui/toast";
import { useStore } from "jotai";
import { useCallback } from "react";

interface UploadTaskActions {
  cancelTask: (id: string) => Promise<void>;
  removeTask: (id: string) => void;
  clearFinished: () => void;
}

/**
 * 管理上传任务取消和列表清理，取消成功后同步服务端用量。
 * @returns 取消、清除已完成及移除展示条目的操作。
 */
export const useUploadTaskActions = (): UploadTaskActions => {
  const store = useStore();

  /** 仅供已完成或已在服务端确认取消的记录调用。 */
  const removeTask = useCallback(
    (id: string) => {
      store.set(uploadTasksAtom, (ids) => ids.filter((item) => item !== id));
      uploadTaskAtomFamily.remove(id);
    },
    [store],
  );

  /**
   * 服务端取消成功后移除任务并刷新预留空间，失败时保留条目。
   * @param id 上传列表中的任务 ID。
   * @returns 取消操作完成的 Promise。
   */
  const cancelTask = useCallback(
    async (id: string) => {
      const task = store.get(uploadTaskAtomFamily(id));
      if (!task || task.cancelling || !canCancelUpload(task.status)) return;
      const authSession = requireSession();
      if (task.ownerId !== authSession.user.id || task.sessionId !== authSession.session.id) {
        return;
      }
      store.set(uploadTaskAtomFamily(id), { ...task, cancelling: true });
      try {
        if (task.instance) await task.instance.cancel();
        else if (task.uploadId) {
          await cancelUploadTask(task.uploadId);
          removeUploadSession(authSession.user.id, task.uploadId);
        }
        if (!isCurrentSession(authSession)) return;
        removeTask(id);
        // 等取消接口成功后再刷新服务端用量，失败时继续保留原预留值。
        void queryClient.invalidateQueries({
          queryKey: fileStatsQueryKey(authSession.user.id),
        });
        toast.success("上传任务已取消");
      } catch (error) {
        if (!isCurrentSession(authSession)) return;
        store.set(uploadTaskAtomFamily(id), (current) =>
          current ? { ...current, cancelling: false } : null,
        );
        toast.error(error instanceof Error ? error.message : "上传任务取消失败");
      }
    },
    [removeTask, store],
  );

  /** 一次性清理历史，未完成任务的队列次序保持不变。 */
  const clearFinished = useCallback(() => {
    const ids = store.get(uploadTasksAtom);
    const finished = new Set(
      ids.filter((id) => {
        const task = store.get(uploadTaskAtomFamily(id));
        return task && isFinishedUpload(task.status);
      }),
    );
    store.set(
      uploadTasksAtom,
      ids.filter((id) => !finished.has(id)),
    );
    finished.forEach((id) => uploadTaskAtomFamily.remove(id));
  }, [store]);

  return { cancelTask, clearFinished, removeTask };
};
