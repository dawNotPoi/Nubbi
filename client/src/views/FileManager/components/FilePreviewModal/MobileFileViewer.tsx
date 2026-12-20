import MobileHeaderActionButton from "@/components/layout/mobile/MobileHeaderActionButton";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { ArrowLeft, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useRef, type ReactElement } from "react";
import PreviewContent from "./PreviewContent";
import type { FilePreviewProps } from "./types";

/**
 * 仅替换滚动中的预览内容，翻页时重置阅读位置并保留工具栏和对话框焦点。
 * @param props 当前文件、当前页可预览的文件位置、下载与切换动作。
 * @returns 占满动态视口并避让四周安全区的手机文件预览。
 */
export default function MobileFileViewer({
  record,
  position,
  onClose,
  onDownload,
  onPrev,
  onNext,
}: FilePreviewProps): ReactElement {
  const closeButton = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPortal>
        <DialogBackdrop className="fixed inset-0 z-[var(--z-dialog)] bg-canvas" />
        <DialogPopup
          initialFocus={closeButton}
          className="fixed inset-x-0 top-0 z-[calc(var(--z-dialog)+1)] flex h-[100dvh] min-w-0 flex-col overflow-hidden bg-surface pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-text-primary outline-none"
          onClick={(event) => event.stopPropagation()}
        >
          <header className="flex min-h-12 shrink-0 items-center gap-2 border-b border-border-row px-1">
            <DialogClose
              render={
                <MobileHeaderActionButton ref={closeButton} label="关闭预览" icon={ArrowLeft} />
              }
            />
            <DialogTitle
              className="min-w-0 flex-1 truncate text-[15px] font-medium"
              aria-live="polite"
            >
              {record.name}
            </DialogTitle>
            {position && (
              <span className="shrink-0 text-xs tabular-nums text-text-muted" aria-live="polite">
                {position.index + 1} / {position.total}
              </span>
            )}
            <MobileHeaderActionButton
              label="下载文件"
              icon={Download}
              onClick={() => onDownload(record)}
            />
          </header>
          <div
            key={record._id}
            className="min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain bg-canvas"
          >
            <PreviewContent record={record} />
          </div>
          {position && position.total > 1 && (
            <footer className="grid shrink-0 grid-cols-2 gap-2 border-t border-border-row px-3 py-1">
              <Button
                className="h-11 text-[15px]"
                variant="ghost"
                icon={<ChevronLeft aria-hidden="true" />}
                disabled={position.index <= 0}
                onClick={onPrev}
              >
                上一个
              </Button>
              <Button
                className="h-11 text-[15px]"
                variant="ghost"
                disabled={position.index >= position.total - 1}
                onClick={onNext}
              >
                下一个
                <ChevronRight aria-hidden="true" />
              </Button>
            </footer>
          )}
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  );
}
