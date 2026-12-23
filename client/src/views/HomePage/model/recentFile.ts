import { formatFileSize } from "@/lib/file/presentation";
import { routes } from "@/utils/routes";
import type { FileEntryItem } from "@shared/contracts/file";
import dayjs from "dayjs";
import "dayjs/locale/zh-cn";
import relativeTime from "dayjs/plugin/relativeTime";

dayjs.extend(relativeTime);

/**
 * 只携带所属目录标识，完整路径交给文件页的面包屑查询补齐。
 * @param file 当前文件，旧记录的时间字段可能为空。
 * @returns 真实目录地址和可用的大小、相对时间。
 */
export function getRecentFileInfo(file: FileEntryItem): { href: string; metadata: string } {
  const href = file.folderId ? `${routes.file}/${file.folderId}` : routes.file;
  const size = formatFileSize(file.size);
  const timestamp = file.updatedAt || file.createdAt;
  const time = timestamp ? dayjs(timestamp) : null;
  const metadata = time?.isValid() ? `${size} · ${time.locale("zh-cn").fromNow()}` : size;
  return { href, metadata };
}
