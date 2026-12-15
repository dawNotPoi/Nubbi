import {
  fetchFileDownloadUrl,
  fetchFileShareDownloadUrl,
  type FileListItem,
  type FileEntryItem,
} from "@/api/file";
import { downloadFromUrl, getErrorMessage } from "../model/file";
import { isArchivePreviewBlocked } from "../model/filePreviewUtils";
import { toast } from "@/components/ui/toast";
import type { Dispatch, SetStateAction } from "react";

interface UseFileAccessActionsOptions {
  setPreviewItem: Dispatch<SetStateAction<FileEntryItem | null>>;
}

/**
 * @param options 预览弹窗的状态入口。
 * @returns 下载、预览和复制分享链接操作。
 */
export function useFileAccessActions({
  setPreviewItem,
}: UseFileAccessActionsOptions) {
  /** 每次下载前获取短时授权地址。 */
  const download = async (item: FileListItem) => {
    if (item.kind !== "file") return;
    try {
      const { url } = await fetchFileDownloadUrl(item._id);
      downloadFromUrl(url, item.name || "download");
    } catch (error) {
      toast.error(getErrorMessage(error, "文件下载失败"));
    }
  };

  /** 跳过目录和不支持在线预览的压缩包。 */
  const preview = (item: FileListItem) => {
    if (item.kind !== "file") return;
    if (isArchivePreviewBlocked(item)) {
      toast.warning("压缩包暂不支持在线预览");
      return;
    }
    setPreviewItem(item);
  };

  /** 只复制经服务端签发的分享地址。 */
  const share = async (item: FileListItem) => {
    if (item.kind !== "file") return;
    try {
      const { url } = await fetchFileShareDownloadUrl(item._id);
      await navigator.clipboard.writeText(url);
      toast.success("分享链接已复制，7 天内有效");
    } catch (error) {
      toast.error(getErrorMessage(error, "分享链接生成失败"));
    }
  };

  return { download, preview, share };
}
