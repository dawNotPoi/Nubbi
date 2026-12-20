import {
  Dialog,
  DialogBackdrop,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import NoteTargetPicker from "@/components/note/NoteTargetPicker";
import type { ComponentProps, ReactElement } from "react";

type NoteTargetPickerOverlayProps = Pick<
  ComponentProps<typeof NoteTargetPicker>,
  "allNotes" | "blockedIds" | "disabled" | "onSelect" | "targets"
> & {
  open: boolean;
  onCancel: () => void;
};

/**
 * 用共享弹窗管理整张目标列表的焦点和退出，取消移动时保留原勾选。
 * @param props 可用目标、禁选范围、移动与关闭回调。
 * @returns 选择笔记移动位置的浮层。
 */
export function NoteTargetPickerOverlay({
  onCancel,
  open,
  ...panelProps
}: NoteTargetPickerOverlayProps): ReactElement {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel();
      }}
    >
      <DialogPortal>
        <DialogBackdrop className="fixed inset-0 z-[var(--z-dialog)] bg-black/10" />
        <DialogPopup className="fixed left-1/2 top-24 z-[calc(var(--z-dialog)+1)] w-[calc(100vw-32px)] max-w-[414px] -translate-x-1/2 overflow-hidden rounded-panel border border-border-button bg-surface shadow-soft outline-none">
          <DialogTitle className="sr-only">移动笔记</DialogTitle>
          <NoteTargetPicker
            {...panelProps}
            className="max-h-[min(512px,calc(100vh-128px))]"
            emptyMessage="暂无可移动的位置"
            placeholder="将笔记移至…"
          />
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  );
}
