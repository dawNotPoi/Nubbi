import FileGlyph from "@/components/file/FileGlyph";
import type { FileEntryItem } from "@shared/contracts/file";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { getRecentFileInfo } from "../../model/recentFile";

/**
 * @param props 账号最近更新的单条文件。
 * @returns 可直接进入所属目录的桌面文件行。
 */
export default function FileRow({ file }: { file: FileEntryItem }): ReactElement {
  const { href, metadata } = getRecentFileInfo(file);
  return (
    <Link
      to={href}
      className="flex min-h-[52px] items-center gap-3 px-4 py-2.5 transition-colors hover:bg-row-hover focus-visible:bg-control-focus focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring motion-reduce:transition-none"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-control bg-surface-subtle text-text-muted [&_svg]:size-[18px]">
        <FileGlyph item={file} />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium text-text-primary" title={file.name}>
        {file.name}
      </span>
      <span className="shrink-0 text-xs text-text-subtle">{metadata}</span>
    </Link>
  );
}
