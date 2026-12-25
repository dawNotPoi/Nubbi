import { toast } from "@/components/ui/toast";
import { useGlobalUpload } from "@/hooks/upload/useGlobalUpload";
import type { AuthSession } from "@/lib/auth/auth-client";
import { isCurrentSession } from "@/lib/auth/auth-navigation";
import { readDroppedFiles } from "@/lib/file/dropFiles";
import {
  useCallback,
  useRef,
  useState,
  type ChangeEventHandler,
  type DragEvent,
  type RefObject,
} from "react";

/** 桌面端同一时间只有一个可接收本地文件的投放区域。 */
export interface HomeDropZone {
  isDraggingOver: boolean;
  dragProps: {
    ref: (target: HTMLElement | null) => void;
    onDragEnter: (event: DragEvent<HTMLElement>) => void;
    onDragOver: (event: DragEvent<HTMLElement>) => void;
    onDragLeave: (event: DragEvent<HTMLElement>) => void;
    onDrop: (event: DragEvent<HTMLElement>) => void;
  };
}

interface HomeFileUpload extends HomeDropZone {
  inputRef: RefObject<HTMLInputElement | null>;
  openFilePicker: () => void;
  handleInputChange: ChangeEventHandler<HTMLInputElement>;
}

/**
 * 所有首页上传入口共用原生选择器与全局队列，统计失败不影响入队。
 * @param session 当前账号会话，文件选择前后均需复核。
 * @returns 常驻输入框绑定、打开动作与桌面拖放事件。
 */
export function useHomeFileUpload(session: AuthSession | null): HomeFileUpload {
  const inputRef = useRef<HTMLInputElement>(null);
  const pickerSession = useRef<AuthSession | null>(null);
  const [isDraggingOver, setDraggingOver] = useState(false);
  const { createUploadTasks } = useGlobalUpload();

  /** 切换布局或首页阶段时，旧投放区可能直接卸载，不再触发离开事件。 */
  const trackDropZone = useCallback((target: HTMLElement | null): void => {
    if (!target) setDraggingOver(false);
  }, []);

  /**
   * @param files 已排除文件夹的原生文件。
   * @param source 选取或投放文件时的会话。
   * @returns 等待入队完成，不等待网络上传。
   */
  async function enqueue(files: File[], source: AuthSession | null): Promise<void> {
    if (!files.length || !isCurrentSession(source)) return;
    try {
      const accepted = await createUploadTasks(files);
      if (accepted > 0 && isCurrentSession(source)) {
        toast.info(`已添加 ${accepted} 个上传任务，可在「文件」中查看进度`);
      }
    } catch {
      if (isCurrentSession(source)) toast.error("无法添加上传任务，请重新选择文件");
    }
  }

  /** 记录打开选择器时的会话，防止返回页面后将文件投递给其他账号。 */
  function openFilePicker(): void {
    if (!isCurrentSession(session)) return;
    pickerSession.current = session;
    inputRef.current?.click();
  }

  /** 先清空原生选择器，允许在任务完成前再次选择同一个文件。 */
  const handleInputChange: ChangeEventHandler<HTMLInputElement> = (event) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    void enqueue(files, pickerSession.current ?? session);
    pickerSession.current = null;
  };

  /** 只接管外部文件，保留文本和站内拖拽的原有行为。 */
  function allowDrop(event: DragEvent<HTMLElement>): void {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setDraggingOver(true);
  }

  return {
    inputRef,
    openFilePicker,
    handleInputChange,
    isDraggingOver,
    dragProps: {
      ref: trackDropZone,
      onDragEnter: allowDrop,
      onDragOver: allowDrop,
      onDragLeave(event) {
        if (!event.dataTransfer.types.includes("Files")) return;
        if (
          event.relatedTarget instanceof Node &&
          event.currentTarget.contains(event.relatedTarget)
        )
          return;
        setDraggingOver(false);
      },
      onDrop(event) {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDraggingOver(false);
        if (!isCurrentSession(session)) return;
        const { files, skippedFolders } = readDroppedFiles(event.dataTransfer);
        if (skippedFolders) toast.info("已跳过文件夹，请选择普通文件");
        void enqueue(files, session);
      },
    },
  };
}
