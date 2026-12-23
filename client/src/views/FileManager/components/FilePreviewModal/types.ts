import type { FileEntryItem } from "@shared/contracts/file";

/** 两种预览布局只消费文件页已校验过的预览游标和下载动作。 */
export interface FilePreviewProps {
  record: FileEntryItem;
  onClose: () => void;
  onDownload: (record: FileEntryItem) => void;
  onNext: () => void;
  onPrev: () => void;
  position?: { index: number; total: number };
}
