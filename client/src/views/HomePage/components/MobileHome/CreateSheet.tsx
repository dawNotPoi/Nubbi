import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetRow,
  SheetTitle,
} from "@/components/ui/sheet";
import { toast } from "@/components/ui/toast";
import { useGlobalUpload } from "@/hooks/upload/useGlobalUpload";
import { authClient } from "@/lib/auth/auth-client";
import { isCurrentSession } from "@/lib/auth/auth-navigation";
import { FilePenLine, Upload, Video } from "lucide-react";
import { useRef, type ChangeEvent, type ReactElement } from "react";

interface CreateSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canCreateNote: boolean;
  onCreateNote: () => void;
  onCreateMeeting: () => void;
}

/**
 * 文件输入框独立于面板挂载，系统选择器返回时面板可已关闭。
 * @param props 面板状态、可用性与创建回调。
 * @returns 新建动作面板和根目录文件选择器。
 */
export default function CreateSheet({
  open,
  onOpenChange,
  canCreateNote,
  onCreateNote,
  onCreateMeeting,
}: CreateSheetProps): ReactElement {
  const picker = useRef<HTMLInputElement>(null);
  const { createUploadTasks } = useGlobalUpload();
  const { data: session } = authClient.useSession();

  /**
   * 新文件交由全局队列上传到根目录。重置输入使再次选择同名文件仍能触发校验。
   * @param event 系统文件选择器的变更事件。
   * @returns 当前批次完成入队，不等待文件传输。
   */
  const uploadFiles = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length || !isCurrentSession(session)) return;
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
    <>
      <input
        ref={picker}
        type="file"
        aria-label="选择要上传的文件"
        multiple
        hidden
        onChange={uploadFiles}
      />
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent showClose>
          <SheetHeader>
            <SheetTitle>新建</SheetTitle>
            <SheetDescription className="sr-only">新建笔记、上传文件或创建会议</SheetDescription>
          </SheetHeader>
          <div className="space-y-1">
            <SheetRow disabled={!canCreateNote} onClick={onCreateNote}>
              <span className="grid size-8 shrink-0 place-items-center rounded-control bg-[var(--entity-note-soft)] text-[var(--entity-note)]">
                <FilePenLine aria-hidden="true" className="size-5" />
              </span>
              新建笔记
            </SheetRow>
            <SheetRow
              onClick={() => {
                picker.current?.click();
                onOpenChange(false);
              }}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-control bg-[var(--entity-file-soft)] text-[var(--entity-file)]">
                <Upload aria-hidden="true" className="size-5" />
              </span>
              上传文件
              <span className="ml-auto text-xs text-text-muted">根目录</span>
            </SheetRow>
            <SheetRow
              onClick={() => {
                onOpenChange(false);
                onCreateMeeting();
              }}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-control bg-[var(--entity-meeting-soft)] text-[var(--entity-meeting)]">
                <Video aria-hidden="true" className="size-5" />
              </span>
              创建会议
            </SheetRow>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
