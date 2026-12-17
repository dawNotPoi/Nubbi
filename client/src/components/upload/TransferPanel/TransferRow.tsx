import { useRef, type ReactElement } from "react";
import { Check, CircleAlert, Pause, Play, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useGlobalUpload } from "@/hooks/upload/useGlobalUpload";
import { splitFileName } from "@/lib/file/presentation";
import { canCancelUpload, UploadStatus } from "@/lib/upload/model";
import type { UploadTask } from "@/store/atom/uploadTaskAtom";
import { transferDetails } from "./transferModel";
import TransferGlyph from "./TransferGlyph";

interface TransferRowProps {
  task: UploadTask;
  onCancel: (id: string) => Promise<void>;
  onRemove: (id: string) => void;
}

/**
 * 仅接管用户指定的续传记录，选错原件时保留现有进度。
 * @param props 等待原件的任务。
 * @returns 单文件选择按钮。
 */
function RestoreFile({ task }: { task: UploadTask }): ReactElement {
  const input = useRef<HTMLInputElement>(null);
  const { createUploadTasks } = useGlobalUpload();
  return (
    <>
      <Button
        className="retryTransfer"
        variant="ghost"
        size="xs"
        aria-label={"选择原文件 " + task.name}
        onClick={() => input.current?.click()}
      >
        重选
      </Button>
      <input
        hidden
        ref={input}
        type="file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void createUploadTasks([file], task.folderId, task.folderName, task.id);
          event.target.value = "";
        }}
      />
    </>
  );
}

/**
 * 文件名保留后缀，按当前上传阶段显示可用动作。移除历史记录不操作目录文件。
 * @param props 任务与取消、移除操作。
 * @returns 未完成的传输行或紧凑的完成记录。
 */
export default function TransferRow({ task, onCancel, onRemove }: TransferRowProps): ReactElement {
  const { status, instance, id } = task;
  const { amount, total, rate, eta } = transferDetails(task);
  const progress = Math.floor(task.progress);
  const [base, suffix] = splitFileName(task.name);
  const folder = task.folderName || (task.folderId ? "原文件夹" : "全部文件");
  const name = (
    <span className="transferName" title={task.name + " · 上传到 " + folder}>
      <span>{base}</span>
      <span>{suffix}</span>
    </span>
  );
  const glyph = <TransferGlyph item={task} suffix={suffix} />;
  if (status === UploadStatus.success)
    return (
      <li className="completedTransfer" aria-label={task.name}>
        {glyph}
        {name}
        <span className="transferTotal">{total}</span>
        <span className="completedMark">
          <Check aria-hidden="true" />
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={"移除记录 " + task.name}
            title="移除记录，保留文件"
            onClick={() => onRemove(id)}
          >
            <X />
          </Button>
        </span>
      </li>
    );

  const paused = status === UploadStatus.paused;
  const failed = !task.cancelling && status === UploadStatus.fail;
  const issue = task.error || "上传失败，请重试";
  return (
    <li className="pendingTransfer" data-state={status} aria-label={task.name}>
      {glyph}
      <div className="transferInfo">
        <div className="transferTitle">
          {name}
          {!failed && <span className="transferPercent">{progress}%</span>}
        </div>
        {failed ? (
          <div className="transferIssue" title={issue}>
            <CircleAlert />
            <span>{issue}</span>
          </div>
        ) : (
          <>
            <Progress
              className="transferProgress"
              label={task.name + " 上传进度"}
              value={progress}
            />
            <div className="transferDetails" title={"上传到 " + folder + eta}>
              <span>
                {amount} / {total}
              </span>
              <span>{rate}</span>
            </div>
          </>
        )}
      </div>
      {!task.cancelling && (
        <div className="transferActions">
          {status === UploadStatus.needsFile && <RestoreFile task={task} />}
          {failed && instance && (
            <Button
              className="retryTransfer"
              variant="ghost"
              size="xs"
              aria-label={"重试 " + task.name}
              onClick={() => instance.retry()}
            >
              <RotateCcw />
              重试
            </Button>
          )}
          {(paused || status === UploadStatus.uploading) && instance && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="toggleTransfer"
              aria-label={(paused ? "继续 " : "暂停 ") + task.name}
              title={paused ? "继续上传" : "暂停上传"}
              onClick={() => (paused ? instance.resume() : instance.pause())}
            >
              {paused ? <Play /> : <Pause />}
            </Button>
          )}
          {canCancelUpload(status) && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="cancelTransfer"
              aria-label={"取消上传 " + task.name}
              title="取消上传"
              onClick={() => void onCancel(id)}
            >
              <X />
            </Button>
          )}
        </div>
      )}
    </li>
  );
}
