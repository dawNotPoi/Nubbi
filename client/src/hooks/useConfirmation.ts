import { confirmDialog, type ConfirmOptions } from "@/components/ui/confirm-dialog";
import { useEffect, useRef } from "react";

/**
 * 只管理当前调用方打开的确认框。重复触发先替换旧确认，切换账号或离开视图时销毁。
 * @param ownerId 发起操作的账号标识。视图本身已按账号重新挂载时可省略。
 * @returns 用本次操作的快照打开确认框，提交和错误处理交由调用方。
 */
export function useConfirmation(ownerId?: string): (options: ConfirmOptions) => void {
  const active = useRef<ReturnType<typeof confirmDialog> | null>(null);

  useEffect(() => {
    return () => {
      active.current?.destroy();
      active.current = null;
    };
  }, [ownerId]);

  return (options) => {
    active.current?.destroy();
    active.current = confirmDialog(options);
  };
}
