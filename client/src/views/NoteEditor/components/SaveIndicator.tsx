import type { NoteSaveStatus } from "@/lib/note/types";
import { AlertCircle, CheckCircle2, LoaderCircle } from "lucide-react";
import type { ReactElement } from "react";

/**
 * @param props 草稿保存状态和是否只显示图标。
 * @returns 编辑状态反馈，空闲或紧凑模式下已保存时省略。
 */
export default function SaveIndicator({
  compact = false,
  status,
}: {
  compact?: boolean;
  status: NoteSaveStatus;
}): ReactElement | null {
  if (status === "idle") return null;

  const isSaving = status === "saving";
  const isError = status === "error";
  const isConflict = status === "conflict";
  if (compact && !isSaving && !isError && !isConflict) return null;

  const label = isSaving
    ? "正在保存"
    : isConflict
      ? "远端版本已更新"
      : isError
        ? "保存失败"
        : "已保存";

  return (
    <div role="status" className="flex items-center gap-1.5 text-xs text-text-muted" title={label}>
      {isSaving ? (
        <LoaderCircle className="size-4 animate-spin text-text-muted" />
      ) : isError || isConflict ? (
        <AlertCircle className="size-4 text-[var(--status-inbox-text)]" />
      ) : (
        <CheckCircle2 className="size-4 text-[var(--status-active-text)]" />
      )}
      <span className={compact ? "sr-only" : "hidden sm:inline"}>{label}</span>
    </div>
  );
}
