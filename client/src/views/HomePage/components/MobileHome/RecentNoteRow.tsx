import type { Note } from "@/api/note";
import MobileIconSlot from "@/components/layout/mobile/MobileIconSlot";
import Image from "@/components/ui/image";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { formatNoteEditedTime, getNoteListStatusLabel } from "@/lib/note/library";
import clsx from "clsx";
import { FileText } from "lucide-react";
import type { ReactElement } from "react";
import { useNoteExcerpt } from "../../hooks/useNoteExcerpt";

interface RecentNoteRowProps {
  note: Note;
  owner: string;
  avatar?: string | null;
  onOpen: (id: string) => void;
}

/**
 * 标题与正文分别截断，常规笔记的摘录可占满整行。
 * @param props 当前笔记、所属账号、作者头像和打开笔记的回调。
 * @returns 可整行打开的最近笔记。
 */
export default function RecentNoteRow({
  note,
  owner,
  avatar,
  onOpen,
}: RecentNoteRowProps): ReactElement {
  const excerpt = useNoteExcerpt(owner, note);
  const statusLabel = getNoteListStatusLabel(note.status);
  return (
    <button
      type="button"
      className="row-feedback flex min-h-[68px] w-full items-center gap-3 px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"
      onClick={() => onOpen(note._id)}
    >
      <MobileIconSlot>
        <FileText />
      </MobileIconSlot>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="flex-1 truncate text-[15px] font-medium leading-5">
            {normalizeNoteTitle(note.title)}
          </span>
          <span className="shrink-0 text-xs text-text-muted">{formatNoteEditedTime(note)}</span>
        </span>
        <span className="mt-1 flex items-center gap-2 text-[13px] leading-5 text-text-muted">
          <span
            className={clsx(
              "min-w-0 flex-1 truncate font-normal",
              excerpt.kind !== "content" && "text-text-subtle",
            )}
          >
            {excerpt.text}
          </span>
          {statusLabel && <span className="shrink-0 text-xs">{statusLabel}</span>}
        </span>
      </span>
      <Image
        key={avatar}
        src={avatar || ""}
        defaultLink="/default.jpg"
        alt=""
        aria-hidden="true"
        className="size-5 shrink-0 rounded-full object-cover ring-1 ring-border-row"
      />
    </button>
  );
}
