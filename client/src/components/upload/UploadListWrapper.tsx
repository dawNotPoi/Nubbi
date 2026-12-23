import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { finishedUploadCountAtom, uploadTasksAtom } from "@/store/atom/uploadTaskAtom";
import { useAtomValue } from "jotai";
import type { ReactElement } from "react";
import { useUploadTaskActions } from "./hooks/useUploadTaskActions";
import UploadItem from "./UploadItem";

/**
 * 手机端关闭面板仅收起列表，上传调度仍由全局队列管理。桌面入口使用独立传输浮层。
 * @param props 由文件页控制的面板开关和关闭动作。
 * @returns 标题固定、任务区域独立滚动的上传抽屉。
 */
export default function UploadListWrapper({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): ReactElement {
  const tasks = useAtomValue(uploadTasksAtom);
  const finishedCount = useAtomValue(finishedUploadCountAtom);
  const { cancelTask, clearFinished, removeTask } = useUploadTaskActions();

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <SheetContent
        showClose
        className="max-h-[min(82dvh,640px)]"
        header={
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <SheetTitle>上传任务</SheetTitle>
              <SheetDescription>共 {tasks.length} 项</SheetDescription>
            </div>
            <Button
              variant="ghost"
              className="h-11 shrink-0 px-2"
              disabled={finishedCount === 0}
              onClick={clearFinished}
            >
              清除已完成
            </Button>
          </div>
        }
      >
        {tasks.length > 0 ? (
          tasks.map((id) => (
            <UploadItem
              key={id}
              id={id}
              onCancel={(taskId) => void cancelTask(taskId)}
              onRemove={removeTask}
            />
          ))
        ) : (
          <p role="status" className="py-10 text-center text-sm text-text-muted">
            暂无上传任务
          </p>
        )}
      </SheetContent>
    </Sheet>
  );
}
