import type { Note } from "@/api/note";
import { Tooltip } from "@/components/ui/tooltip";
import { Globe2, LockKeyhole } from "lucide-react";
import type { ReactElement } from "react";

/**
 * 区分已发布和保留开关但因密码不可见的笔记。手机行内直接提供说明，不依赖悬停。
 * @param props 本篇的发布标志、密码保护状态与列表所在平台。
 * @returns 已开启发布的笔记标记，未开启时不额外占位。
 */
export default function NotePublicationMark({
  note,
  mobile = false,
}: {
  note: Pick<Note, "published" | "password">;
  mobile?: boolean;
}): ReactElement | null {
  if (!note.published) return null;
  const protectedByPassword = Boolean(note.password);
  const Icon = protectedByPassword ? LockKeyhole : Globe2;
  const label = protectedByPassword ? "已开启发布，密码保护期间不公开" : "已公开";
  const color = protectedByPassword ? "text-text-muted" : "text-[var(--accent-text)]";
  if (mobile) {
    return (
      <span
        className={`inline-flex shrink-0 items-center gap-1 text-xs font-normal ${color}`}
        role="img"
        aria-label={label}
      >
        <Icon className="size-3.5" aria-hidden="true" />
        {protectedByPassword ? "密码保护" : "已公开"}
      </span>
    );
  }
  return (
    <Tooltip content={label}>
      <Icon className={`ml-2 size-3.5 shrink-0 ${color}`} aria-label={label} role="img" />
    </Tooltip>
  );
}
