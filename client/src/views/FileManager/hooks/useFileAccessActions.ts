import { fetchFileDownloadUrl, fetchFileShareDownloadUrl } from "@/api/fileAccess";
import type { FileListItem, FileEntryItem } from "@shared/contracts/file";
import { downloadFromUrl, getErrorMessage } from "../model/file";
import { isArchivePreviewBlocked } from "../model/filePreviewUtils";
import { toast } from "@/components/ui/toast";
import { useState, useMemo } from "react";

/** 文件访问能力和当前页的预览游标，目录和受限压缩包不参与切换。 */
export interface FileAccess {
  previewItem: FileEntryItem | null;
  previewPosition?: { index: number; total: number };
  preview: (item: FileListItem) => void;
  closePreview: () => void;
  previewPrev: () => void;
  previewNext: () => void;
  download: (item: FileListItem) => Promise<void>;
  share: (item: FileListItem) => Promise<void>;
}

/**
 * @param items 当前目录页的文件与文件夹。
 * @returns 预览、相邻文件切换、下载和复制分享链接操作。
 */
export function useFileAccessActions(items: FileListItem[]): FileAccess {
  const [previewItem, setPreviewItem] = useState<FileEntryItem | null>(null);
  const previewableItems = useMemo(
    () =>
      items.filter(
        (item): item is FileEntryItem => item.kind === "file" && !isArchivePreviewBlocked(item),
      ),
    [items],
  );
  const previewIndex = previewItem
    ? previewableItems.findIndex((item) => item._id === previewItem._id)
    : -1;
  const previewPosition =
    previewIndex >= 0 ? { index: previewIndex, total: previewableItems.length } : undefined;
  /** 预览切换只遍历当前页可预览文件。 */
  const previewPrev = (): void => {
    if (previewIndex > 0) setPreviewItem(previewableItems[previewIndex - 1]);
  };
  /** 到达末尾不跳到下一页。 */
  const previewNext = (): void => {
    if (previewIndex >= 0 && previewIndex < previewableItems.length - 1) {
      setPreviewItem(previewableItems[previewIndex + 1]);
    }
  };
  /** 每次下载前获取短时授权地址。 */
  const download = async (item: FileListItem): Promise<void> => {
    if (item.kind !== "file") return;
    try {
      const { url } = await fetchFileDownloadUrl(item._id);
      downloadFromUrl(url, item.name || "download");
    } catch (error) {
      toast.error(getErrorMessage(error, "文件下载失败"));
    }
  };

  /** 跳过目录和不支持在线预览的压缩包。 */
  const preview = (item: FileListItem): void => {
    if (item.kind !== "file") return;
    if (isArchivePreviewBlocked(item)) {
      toast.warning("压缩包暂不支持在线预览");
      return;
    }
    setPreviewItem(item);
  };

  /** 只复制经服务端签发的分享地址。 */
  const share = async (item: FileListItem): Promise<void> => {
    if (item.kind !== "file") return;
    try {
      const { url } = await fetchFileShareDownloadUrl(item._id);
      await navigator.clipboard.writeText(url);
      toast.success("分享链接已复制，7 天内有效");
    } catch (error) {
      toast.error(getErrorMessage(error, "分享链接生成失败"));
    }
  };

  return {
    previewItem,
    previewPosition,
    previewPrev,
    previewNext,
    closePreview: () => setPreviewItem(null),
    download,
    preview,
    share,
  };
}
