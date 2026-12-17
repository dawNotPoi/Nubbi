import { Button } from "@/components/ui/button";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import type { ReactElement } from "react";

interface SaveConflictNoticeProps {
  content: string;
  loadRemoteAfterBackup: (content: string) => boolean;
}

/**
 * 保留用户正在编辑的 Markdown，备份后才采用远端正文。
 * @param props 当前草稿及按备份内容核对的恢复操作。
 * @returns 笔记版本冲突提示与备份入口。
 */
export default function SaveConflictNotice({
  content,
  loadRemoteAfterBackup,
}: SaveConflictNoticeProps): ReactElement {
  /** 浏览器限制剪贴板访问时，让用户从只读文本框手动备份。 */
  async function backUpDraft(): Promise<void> {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      confirmDialog({
        title: "手动备份当前草稿",
        content: (
          <Textarea
            aria-label="待备份的 Markdown 正文"
            readOnly
            value={content}
            onFocus={(event) => event.currentTarget.select()}
          />
        ),
        okText: "已备份，载入最新版",
        onOk: () => {
          loadRemoteAfterBackup(content);
        },
      });
      return;
    }
    if (loadRemoteAfterBackup(content)) toast.success("草稿已复制，可粘贴到最新版中");
  }

  return (
    <div
      className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-border-row bg-surface-subtle px-4 py-1 text-sm"
      role="status"
    >
      <span>远端正文已更新，当前草稿尚未保存。</span>
      <Button variant="outline" size="sm" onClick={backUpDraft}>
        复制草稿并载入最新版
      </Button>
    </div>
  );
}
