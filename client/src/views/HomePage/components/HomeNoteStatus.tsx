import type { Note } from "@/api/note";
import { getNoteListStatusLabel } from "@/lib/note/library";
import clsx from "clsx";
import type { ReactElement } from "react";

/**
 * @param props 与笔记库共用的笔记状态。
 * @returns 收件箱或归档胶囊，常规笔记不显示状态。
 */
export default function HomeNoteStatus({ status }: Pick<Note, "status">): ReactElement | null {
  const label = getNoteListStatusLabel(status);
  if (!label) return null;
  return (
    <span
      className={clsx(
        "shrink-0 rounded-compact px-1.5 text-[11px] font-medium leading-[18px]",
        status === "inbox"
          ? "bg-[var(--status-inbox-bg)] text-[var(--status-inbox-text)]"
          : "bg-[var(--status-archived-bg)] text-[var(--status-archived-text)]",
      )}
    >
      {label}
    </span>
  );
}
