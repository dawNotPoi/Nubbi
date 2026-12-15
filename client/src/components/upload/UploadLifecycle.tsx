import type { AuthSession } from "@/lib/auth/auth-client";
import { isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import { getUploadTaskStatus } from "@/api/file";
import { getUploadProgress } from "@/lib/upload/progress";
import {
  type UploadTask,
  hasActiveUploadAtom,
  nextUploadTaskAtom,
  uploadTaskAtomFamily,
  uploadTasksAtom,
} from "@/store/atom/FileAtom";
import { UploadStatus } from "@/utils/file";
import { toast } from "@/components/ui/toast";
import { useAtomValue, useStore } from "jotai";
import { useEffect } from "react";
import {
  consumeLegacyUploadNames,
  getLegacyUploadSessions,
  getUploadSessions,
  migrateLegacyUploadSession,
  removeLegacyUploadSession,
  removeUploadSession,
} from "@/lib/upload/session";
import { authClient } from "@/lib/auth/auth-client";
import { isAuthNavigating } from "@/lib/auth/auth-navigation";
import type { UploadSession } from "@/lib/upload/model";
import type { UploadTaskStatusData } from "@/api/fileUpload";

/** 恢复任务使用独立前缀，避免与本地队列 ID 冲突。 */
const restoredTaskId = (ownerId: string, uploadId: string): string =>
  `restored:${ownerId}:${uploadId}`;

/**
 * 把已由认证接口确认归属的上传会话转换为只等待用户重选文件的任务。
 * @param authSession 当前账号会话。
 * @param session 已确认 ownerId 的本地会话。
 * @param status 服务端授权查询返回的任务状态。
 * @returns 可安全展示文件名的恢复任务。
 */
const createRestoredTask = (
  authSession: AuthSession,
  session: UploadSession,
  status: UploadTaskStatusData,
): UploadTask => {
  const completed = status.uploadedChunks.length;
  return {
    ownerId: authSession.user.id,
    sessionId: authSession.session.id,
    id: restoredTaskId(authSession.user.id, session.uploadId),
    name: session.name,
    hash: session.hash,
    size: session.size,
    folderId: session.folderId,
    folderName: session.folderName,
    uploadId: session.uploadId,
    progress: getUploadProgress(session.size, completed, session.totalChunks),
    uploadedBytes: status.uploadedChunks.reduce((bytes, index) =>
      bytes + Math.min(session.chunkSize, session.size - index * session.chunkSize), 0),
    speed: 0,
    status: UploadStatus.needsFile,
    error: status.error || undefined,
    instance: null,
  };
};

/**
 * 上传任务的生命周期管理器（无 UI，常驻应用根节点）。
 * - 启动时从 localStorage 恢复上次中断的上传任务，查询服务端已传分块，
 *   重建为 needsFile 状态的条目供用户续传；已完成的会话会被清理。
 * - 存在活跃上传时监听 beforeunload，拦截页面关闭/刷新，防止上传丢失。
 * @returns 不渲染可见内容。
 */
export default function UploadLifecycle() {
  const store = useStore();
  const { data: session } = authClient.useSession();
  const ownerId = session?.user.id;
  const sessionId = session?.session.id;
  const hasActiveUpload = useAtomValue(hasActiveUploadAtom);
  const nextTask = useAtomValue(nextUploadTaskAtom);

  // 文件页卸载后仍需补位。开始校验会同步占用名额，再次执行时复查队首以免重复启动。
  useEffect(() => {
    if (!nextTask || nextTask.sessionId !== sessionId || nextTask.ownerId !== ownerId) return;
    /** 用户取消、切换账号或队首变化后，过期的回调不能再启动原任务。 */
    const start = (): void => {
      if (isAuthNavigating() || store.get(nextUploadTaskAtom) !== nextTask) return;
      void nextTask.instance?.upload();
    };
    const delay = (nextTask.slotRetryAt ?? 0) - Date.now();
    if (delay <= 0) return start();
    const timer = window.setTimeout(start, delay);
    return () => window.clearTimeout(timer);
  }, [nextTask, ownerId, sessionId, store]);

  // 有活跃上传时，拦截页面关闭/刷新，防止上传中断丢失
  useEffect(() => {
    if (!hasActiveUpload) return;
    /** 主动切换账号时尊重认证导航，其余情况下提醒队列尚有未完成任务。 */
    const handler = (event: BeforeUnloadEvent): void => {
      if (isAuthNavigating()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasActiveUpload]);

  useEffect(() => {
    if (!ownerId || !sessionId || isAuthNavigating()) return;
    let restoreVersion = 0;

    /** @param authSession 新认证账号会话。@returns 已完成服务端归属探针的 Promise。 */
    const restore = async (authSession: AuthSession): Promise<void> => {
      const version = ++restoreVersion;
      const legacyNames = consumeLegacyUploadNames();
      if (legacyNames.length > 0) {
        toast.warning(
          `发现 ${legacyNames.length} 个旧版中断任务，请重新选择原文件续传`,
        );
      }

      const ownedSessions = getUploadSessions(authSession.user.id);
      const legacySessions = getLegacyUploadSessions();
      let restoredCount = 0;
      await Promise.all(
        [...ownedSessions, ...legacySessions].map(async (candidate) => {
          try {
            const response = await getUploadTaskStatus(candidate.uploadId);
            if (
              version !== restoreVersion ||
              !isCurrentSession(authSession)
            ) {
              return;
            }
            if (response.data.status === "completed") {
              if ("ownerId" in candidate) {
                removeUploadSession(authSession.user.id, candidate.uploadId);
              } else {
                removeLegacyUploadSession(candidate.uploadId);
              }
              return;
            }
            const session =
              "ownerId" in candidate && typeof candidate.ownerId === "string"
                ? { ...candidate, ownerId: candidate.ownerId }
                : migrateLegacyUploadSession(authSession.user.id, candidate.uploadId);
            if (!session) return;
            const task = createRestoredTask(authSession, session, response.data);
            if (store.get(uploadTasksAtom).some((id) =>
              store.get(uploadTaskAtomFamily(id))?.uploadId === task.uploadId,
            )) return;
            store.set(uploadTaskAtomFamily(task.id), task);
            store.set(uploadTasksAtom, (ids) =>
              ids.includes(task.id) ? ids : [task.id, ...ids],
            );
            restoredCount += 1;
          } catch {
            // 403/404、网络错误与 5xx 都保留本地记录；未确认归属时绝不显示文件名。
          }
        }),
      );
      if (
        version === restoreVersion &&
        isCurrentSession(authSession) &&
        restoredCount > 0
      ) {
        toast.info("存在未完成上传，请在文件页重新选择原文件续传");
      }
    };

    void restore(requireSession());
    /** @returns 无返回值；只释放内存任务，账号绑定的续传记录继续保留。 */
    const cleanup = (): void => {
      restoreVersion += 1;
      const ids = store.get(uploadTasksAtom);
      ids.forEach((id) => {
        store.get(uploadTaskAtomFamily(id))?.instance?.dispose();
      });
      store.set(uploadTasksAtom, []);
      ids.forEach((id) => uploadTaskAtomFamily.remove(id));
    };
    window.addEventListener("pagehide", cleanup);
    return () => {
      window.removeEventListener("pagehide", cleanup);
      cleanup();
    };
  }, [store, ownerId, sessionId]);

  return null;
}
