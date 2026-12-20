import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/useIsMobile";
import { ChevronLeft, ChevronRight, FileText, Presentation, Table2 } from "lucide-react";
import { useRef, type KeyboardEventHandler, type ReactElement } from "react";
import { getPreviewCategory } from "../../model/filePreviewUtils";
import MobileFileViewer from "./MobileFileViewer";
import PreviewContent from "./PreviewContent";
import type { FilePreviewProps } from "./types";

interface FilePreviewModalProps extends FilePreviewProps {
  onKeyDown?: KeyboardEventHandler<HTMLElement>;
}

/**
 * @param props 文件、预览位置与页面按需提供的本地操作。
 * @returns 保留媒体和文档控件焦点的预览弹窗。
 */
export default function FilePreviewModal(props: FilePreviewModalProps): ReactElement {
  const isMobile = useIsMobile();
  const preview = useRef<HTMLDivElement>(null);
  if (isMobile) return <MobileFileViewer {...props} />;

  const { record, onClose, onDownload, onNext, onPrev, onKeyDown, position } = props;
  const previewCategory = getPreviewCategory(record);
  const hasPrev = position && position.index > 0;
  const hasNext = position && position.index < position.total - 1;

  /**
   * @returns 与桌面预览文件类别相符的标题图标。
   */
  const previewTitleIcon = (): ReactElement => {
    switch (previewCategory) {
      case "sheet":
        return <Table2 className="size-4 text-text-muted" />;
      case "slide":
        return <Presentation className="size-4 text-text-muted" />;
      default:
        return <FileText className="size-4 text-text-muted" />;
    }
  };

  return (
    <Modal
      open
      initialFocus={preview}
      onCancel={onClose}
      width={960}
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button variant="outline" onClick={onClose}>
            关闭
          </Button>
          <Button variant="primary" onClick={() => onDownload(record)}>
            下载文件
          </Button>
        </div>
      }
      title={
        <div className="flex min-w-0 items-center gap-2">
          {previewTitleIcon()}
          <span className="truncate">{record.name}</span>
          {position && position.total > 1 ? (
            <span className="shrink-0 text-xs font-normal tabular-nums text-text-subtle">
              {position.index + 1} / {position.total}
            </span>
          ) : null}
        </div>
      }
      className="max-h-[calc(100dvh-24px)] overflow-y-auto"
    >
      <div className="relative outline-none" ref={preview} tabIndex={-1} onKeyDown={onKeyDown}>
        {hasPrev ? (
          <button
            aria-label="上一个文件"
            className="absolute left-1 top-1/2 z-10 grid size-9 -translate-y-1/2 place-items-center rounded-full border border-border-button bg-surface text-text-primary shadow-md tool-feedback"
            onClick={() => {
              onPrev();
              preview.current?.focus();
            }}
            type="button"
          >
            <ChevronLeft className="size-4" />
          </button>
        ) : null}
        <PreviewContent key={record._id} record={record} />
        {hasNext ? (
          <button
            aria-label="下一个文件"
            className="absolute right-1 top-1/2 z-10 grid size-9 -translate-y-1/2 place-items-center rounded-full border border-border-button bg-surface text-text-primary shadow-md tool-feedback"
            onClick={() => {
              onNext();
              preview.current?.focus();
            }}
            type="button"
          >
            <ChevronRight className="size-4" />
          </button>
        ) : null}
      </div>
    </Modal>
  );
}
