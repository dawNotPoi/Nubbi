import FileGlyph from "@/components/file/FileGlyph";
import type { FileEntryItem } from "@shared/contracts/file";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { getRecentFileInfo } from "../../model/recentFile";
import HomeFileName from "../HomeFileName";

/**
 * @param props 账号最近更新的单条文件。
 * @returns 可直接进入所属目录的桌面文件行。
 */
export default function FileRow({ file }: { file: FileEntryItem }): ReactElement {
  const { href, metadata } = getRecentFileInfo(file);
  return (
    <Link
      to={href}
      className="row-feedback flex h-12 items-center gap-3 px-3.5 text-[13px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-border motion-safe:transition-colors"
    >
      <span
        data-pdf={/\.pdf$/i.test(file.name)}
        className="grid size-[30px] shrink-0 place-items-center rounded-control border border-border-row bg-surface-subtle [&_svg]:size-4"
      >
        <FileGlyph item={file} />
      </span>
      <HomeFileName name={file.name} />
      <span className="shrink-0 text-xs text-text-muted tabular-nums">{metadata}</span>
    </Link>
  );
}
