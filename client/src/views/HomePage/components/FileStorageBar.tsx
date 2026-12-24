import { fetchFileStats, fileStatsQueryKey } from "@/api/file";
import { Progress } from "@/components/ui/progress";
import { toast } from "@/components/ui/toast";
import { FileUploadButton } from "@/components/upload/FileUploadButton";
import { useGlobalUpload } from "@/hooks/upload/useGlobalUpload";
import { authClient } from "@/lib/auth/auth-client";
import { isCurrentSession } from "@/lib/auth/auth-navigation";
import { formatFileSize } from "@/lib/file/presentation";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import type { ReactElement, RefObject } from "react";

/**
 * 文件和用量独立加载，任一查询失败时仍可将文件加入根目录上传队列。
 * @param props 供手机快捷操作打开同一多选文件输入框的可选引用。
 * @returns 两端共用的空间摘要与上传入口。
 */
export default function FileStorageBar({
  inputRef,
}: {
  inputRef?: RefObject<HTMLInputElement | null>;
}): ReactElement {
  const { data: session } = authClient.useSession();
  const owner = session?.user.id ?? "";
  const { createUploadTasks } = useGlobalUpload();
  const { data: stats, isLoading, isError } = useQuery({
    queryKey: fileStatsQueryKey(owner),
    queryFn: fetchFileStats,
    enabled: Boolean(owner),
  });
  const total = stats ? stats.usedBytes + stats.reservedBytes : 0;

  /**
   * 文件选择器返回时再次确认会话，避免向切换后的账号提交文件。
   * @param files 本次选择的本地文件。
   * @returns 文件入队后结束，不等待网络传输。
   */
  const upload = async (files: File[]): Promise<void> => {
    if (!isCurrentSession(session)) return;
    try {
      const accepted = await createUploadTasks(files);
      if (accepted && isCurrentSession(session)) {
        toast.info(`已添加 ${accepted} 个上传任务，可在「文件」中查看进度`);
      }
    } catch {
      if (isCurrentSession(session)) toast.error("无法添加上传任务，请重新选择文件");
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 border-t border-border-row bg-surface-subtle/60 px-4 py-2.5 text-xs text-text-muted max-md:px-3 max-md:py-1.5">
      {isLoading ? (
        <span role="status">
          <span className="sr-only">正在加载存储空间…</span>
          <span className="block h-3 w-24 rounded-compact bg-skeleton motion-safe:animate-pulse" />
        </span>
      ) : !isError && stats && stats.quotaBytes > 0 ? (
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <span>已用 {formatFileSize(total)} / {formatFileSize(stats.quotaBytes)}</span>
          <Progress
            label="已使用和预留空间"
            className="w-16 sm:w-20"
            value={(total / stats.quotaBytes) * 100}
            error={total >= stats.quotaBytes * 0.9}
          />
        </div>
      ) : (
        <span>存储空间</span>
      )}
      <FileUploadButton
        inputRef={inputRef}
        variant="outline"
        className={cn(
          "h-7 shrink-0 gap-1.5 px-2.5 text-xs max-md:min-h-11 pointer-coarse:min-h-11",
          "max-md:relative max-md:isolate max-md:border-0 max-md:bg-transparent",
          "max-md:before:absolute max-md:before:inset-x-0 max-md:before:-z-10 max-md:before:h-7 max-md:before:rounded-full max-md:before:border max-md:before:border-border-button max-md:before:bg-surface",
        )}
        disabled={!owner}
        onSelect={(files) => void upload(files)}
      />
    </div>
  );
}
