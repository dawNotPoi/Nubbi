import FileGlyph from "@/components/file/FileGlyph";
import MobileIconSlot from "@/components/layout/mobile/MobileIconSlot";
import { routes } from "@/utils/routes";
import type { FileEntryItem } from "@shared/contracts/file";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { getRecentFileInfo } from "../../model/recentFile";
import HomeFileName from "../HomeFileName";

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
      data-pdf={/\.pdf$/i.test(file.name)}
      className="row-feedback flex min-h-[60px] items-center gap-2.5 px-3 py-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-border motion-safe:transition-colors"
    >
      <MobileIconSlot>
        <FileGlyph item={file} />
      </MobileIconSlot>
      <span className="min-w-0 flex-1 text-sm leading-5">
        <HomeFileName name={file.name} />
        <span className="mt-0.5 block truncate text-[12.5px] leading-[18px] text-text-muted tabular-nums">
          {metadata}
        </span>
      </span>
    </Link>
  );
}
