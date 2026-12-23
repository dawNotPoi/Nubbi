import FileGlyph from "@/components/file/FileGlyph";
import { routes } from "@/utils/routes";
import type { FileEntryItem } from "@shared/contracts/file";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { getRecentFileInfo } from "../../model/recentFile";

/**
 * @param props 首页展示的文件记录。
 * @returns 将首页标记为返回来源、整行可进入所属目录的手机文件行。
 */
export default function RecentFileRow({ file }: { file: FileEntryItem }): ReactElement {
  const { href, metadata } = getRecentFileInfo(file);
  return (
    <Link
      to={href}
      state={{ mobileReturnTo: routes.home }}
      className="row-feedback flex min-h-[68px] items-center gap-3 px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring motion-reduce:transition-none"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-control bg-[var(--entity-file-soft)] text-[var(--entity-file)] [&_svg]:size-[18px]">
        <FileGlyph item={file} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium leading-5" title={file.name}>
          {file.name}
        </span>
        <span className="mt-1 block text-[13px] leading-5 text-text-muted">{metadata}</span>
      </span>
    </Link>
  );
}
