import { uploadTaskAtomFamily } from "@/store/atom/uploadTaskAtom";
import {
  canCancelUpload,
  isFinishedUpload,
  UPLOAD_STATUS_LABEL,
  UploadStatus,
} from "@/lib/upload/model";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useAtomValue } from "jotai";
import { formatFileSize } from "@/lib/file/presentation";
import type { ReactElement } from "react";

/**
 * @param props 任务 ID 与取消、清理动作。
 * @returns 移动端上传面板中的一项传输。
 */
export default function UploadItem({
  id,
  onCancel,
  onRemove,
}: {
  id: string;
  onCancel: (id: string) => void;
  onRemove: (id: string) => void;
}): ReactElement | null {
  const task = useAtomValue(uploadTaskAtomFamily(id));
  if (!task) return null;

  const canPause = !task.cancelling && task.status === UploadStatus.uploading && task.instance;
  const canResume = !task.cancelling && task.status === UploadStatus.paused && task.instance;
  const canRetry = !task.cancelling && task.status === UploadStatus.fail && task.instance;
  const canCancel = !task.cancelling && canCancelUpload(task.status);
  const canRemove = isFinishedUpload(task.status);
  const remainingSeconds =
    task.speed > 0 ? Math.max(0, (task.size - (task.uploadedBytes ?? 0)) / task.speed) : 0;

  return (
    <article className="space-y-2 border-b border-border-row py-3 last:border-0">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm text-text-primary">{task.name}</p>
          <p className="truncate text-xs text-text-muted">
            {formatFileSize(task.size)}
            {task.folderName ? ` · 上传到 ${task.folderName}` : ""}
          </p>
        </div>
        <span className="shrink-0 text-xs text-text-muted">
          {task.cancelling ? "正在取消" : UPLOAD_STATUS_LABEL[task.status]}
        </span>
      </header>
      <Progress value={task.progress} error={task.status === UploadStatus.fail} />
      {task.error && (
        <p className="break-words text-xs text-destructive-foreground">{task.error}</p>
      )}
      {task.status === UploadStatus.needsFile && (
        <p className="text-xs text-text-muted">请点击上传并重新选择同一文件</p>
      )}
      <footer className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-xs text-text-subtle">
          {task.status === UploadStatus.uploading
            ? `${formatFileSize(task.speed) + "/s"}${
                remainingSeconds > 0 ? ` · 约 ${Math.ceil(remainingSeconds)} 秒` : ""
              }`
            : ""}
        </span>
        <div className="flex shrink-0 gap-1 [&>button]:h-11 [&>button]:min-w-11">
          {canPause && (
            <Button variant="ghost" onClick={() => task.instance?.pause()}>
              暂停
            </Button>
          )}
          {canResume && (
            <Button variant="ghost" onClick={() => task.instance?.resume()}>
              继续
            </Button>
          )}
          {canRetry && (
            <Button variant="ghost" onClick={() => task.instance?.retry()}>
              重试
            </Button>
          )}
          {canCancel && (
            <Button
              variant="destructive"
              aria-label={`取消上传：${task.name}`}
              onClick={() => onCancel(id)}
            >
              取消
            </Button>
          )}
          {canRemove && (
            <Button
              variant="ghost"
              aria-label={`移除记录：${task.name}`}
              onClick={() => onRemove(id)}
            >
              移除
            </Button>
          )}
        </div>
      </footer>
    </article>
  );
}
