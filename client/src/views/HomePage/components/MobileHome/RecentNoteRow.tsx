import type { Note } from "@/api/note";
import MobileIconSlot from "@/components/layout/mobile/MobileIconSlot";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { formatNoteEditedTime } from "@/lib/note/library";
import { routes } from "@/utils/routes";
import { SquarePen } from "lucide-react";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { useNoteExcerpt } from "../../hooks/useNoteExcerpt";
import HomeNoteStatus from "../HomeNoteStatus";

/**
 * @param props 当前笔记与所属账号。
 * @returns 保留编辑时间、状态与正文预览的手机笔记行。
 */
export default function RecentNoteRow({
  note,
  owner,
}: {
  note: Note;
  owner: string;
}): ReactElement {
  const excerpt = useNoteExcerpt(owner, note);
  const title = normalizeNoteTitle(note.title);
  return (
    <Link
      to={routes.note(note._id)}
      state={{ mobileReturnTo: routes.home }}
      className="row-feedback flex min-h-[60px] items-center gap-2.5 px-3 py-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-border motion-safe:transition-colors"
    >
      <MobileIconSlot>
        <SquarePen className="text-[var(--button-primary-outline-text)]" />
      </MobileIconSlot>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="flex-1 truncate text-sm font-medium leading-5" title={title}>
            {title}
          </span>
          <span className="shrink-0 text-xs text-text-muted tabular-nums">
            {formatNoteEditedTime(note)}
          </span>
        </span>
        <span className="mt-0.5 flex min-h-[18px] items-center gap-2 text-[12.5px] leading-[18px] text-text-muted">
          {excerpt.kind === "loading" ? (
            <span
              aria-hidden="true"
              className="mr-auto h-3 w-2/3 rounded-compact bg-skeleton motion-safe:animate-pulse"
            />
          ) : (
            <span className="min-w-0 flex-1 truncate">{excerpt.text}</span>
          )}
          <HomeNoteStatus status={note.status} />
        </span>
      </span>
    </Link>
  );
}
