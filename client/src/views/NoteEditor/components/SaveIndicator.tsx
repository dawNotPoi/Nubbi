import { Button } from "@/components/ui/button";
import type { NoteSaveStatus } from "@/lib/note/types";
import { AlertCircle, LoaderCircle, RefreshCw } from "lucide-react";
import type { ReactElement } from "react";

/**
 * 桌面预留固定宽度，保存成功时安静退场，异常一直保留到用户处理。
 * @param props 本篇草稿、上传状态与重试操作。
 * @returns 两端共用的状态反馈。
 */
export default function SaveIndicator({
  compact,
  status,
  uploading,
  onRetry,
}: {
  compact?: boolean;
  status: NoteSaveStatus;
  uploading: boolean;
  onRetry: () => void;
}): ReactElement {
  const conflict = status === "conflict";
  const label = conflict
    ? "远端版本已更新"
    : uploading
      ? "上传中"
      : status === "saving"
        ? "保存中"
        : "";
  return (
    <div role="status" className={compact ? "flex items-center" : "flex w-32 justify-end"}>
      {status === "error" ? (
        <Button
          size={compact ? "icon" : "toolbar"}
          variant="ghost"
          onClick={onRetry}
          className="rounded-full text-xs text-[var(--danger-text)]"
          aria-label="保存失败 · 重试"
        >
          <RefreshCw aria-hidden="true" />
          {!compact && "保存失败 · 重试"}
        </Button>
      ) : (
        label && (
          <span className="flex items-center gap-1.5 rounded-full bg-surface-subtle px-2 py-1 text-xs text-text-muted">
            {conflict ? (
              <AlertCircle className="size-4" />
            ) : (
              <LoaderCircle className="size-3.5 motion-safe:animate-spin" />
            )}
            <span className={compact ? "sr-only" : undefined}>{label}</span>
          </span>
        )
      )}
    </div>
  );
}
