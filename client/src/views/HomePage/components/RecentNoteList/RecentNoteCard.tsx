import { getNoteAncestors, type Note } from "@/api/note";
import { NoteTag } from "@/components/note/NoteTag";
import Image from "@/components/ui/image";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { noteKeys } from "@/lib/note/keys";
import { formatNoteEditedTime, getNoteListStatusLabel } from "@/lib/note/library";
import { routes } from "@/utils/routes";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { FolderClosed } from "lucide-react";
import type { ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import { useNoteExcerpt } from "../../hooks/useNoteExcerpt";
import HomeNoteStatus from "../HomeNoteStatus";

const CARD_BASE = "h-[var(--note-card-height)] shrink-0 min-w-0";

/**
 * 列表溢出时为边缘 72px 透明渐变遮罩预留半露预览位，避免完整卡片的圆角被遮罩削弱。
 * @param count 当前列表项数量。
 * @returns 与视口列数和溢出状态匹配的卡片宽度类名。
 */
const cardWidthClass = (count: number): string =>
  clsx(
    CARD_BASE,
    count > 1 ? "w-[calc(100%_-_72px)]" : "w-full",
    count > 2 ? "@[520px]:w-[calc((100%_-_88px)/2)]" : "@[520px]:w-[calc((100%_-_16px)/2)]",
    count <= 2
      ? "@[800px]:w-[calc((100%_-_16px)/2)]"
      : count === 3
        ? "@[800px]:w-[calc((100%_-_32px)/3)]"
        : "@[800px]:w-[calc((100%_-_104px)/3)]",
  );

interface RecentNoteCardProps {
  note: Note;
  itemCount: number;
  owner: string;
  avatar?: string | null;
}

/**
 * 以标题、摘录和标签预览笔记，底部显示当前头像、可用的父级目录与编辑时间。
 * @param props 最近笔记、当前列表项数量、所属账号和头像。
 * @returns 最近笔记卡片。
 */
export function RecentNoteCard({
  note,
  itemCount,
  owner,
  avatar,
}: RecentNoteCardProps): ReactElement {
  const navigate = useNavigate();
  const title = normalizeNoteTitle(note.title);
  const statusLabel = getNoteListStatusLabel(note.status);
  const editedTime = formatNoteEditedTime(note);
  const cardLabel = [`打开笔记：${title}`, statusLabel, editedTime].filter(Boolean).join("，");
  const tags = note.tags ?? [];
  const excerpt = useNoteExcerpt(owner, note);
  const { data: ancestors, isSuccess: pathLoaded } = useQuery({
    queryKey: noteKeys.ancestors(owner, note._id),
    queryFn: () => getNoteAncestors(note._id),
    enabled: Boolean(owner && note.parentId),
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });
  const directoryTitles =
    note.parentId && pathLoaded && ancestors.length > 0
      ? ["我的笔记", ...ancestors.map((item) => normalizeNoteTitle(item.title))]
      : undefined;
  const parentTitle = directoryTitles?.[directoryTitles.length - 1];
  const fullPath = directoryTitles?.join(" / ");
  const pathId = parentTitle ? `recent-note-path-${note._id}` : undefined;

  return (
    <li className={cardWidthClass(itemCount)}>
      <button
        type="button"
        className={clsx(
          "relative flex size-full flex-col overflow-hidden rounded-panel border border-border-button bg-surface px-4 py-3 text-left",
          "shadow-[var(--shadow-card)] hover:border-border-strong hover:shadow-[var(--shadow-card-hover)]",
          "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-border",
          "motion-safe:transition-[border-color,box-shadow,translate,scale] motion-safe:duration-150 motion-safe:hover:-translate-y-0.5 motion-safe:active:scale-[var(--press-scale-row)]",
        )}
        onFocus={(event) => {
          if (!event.currentTarget.matches(":focus-visible")) return;
          const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          event.currentTarget.scrollIntoView({
            block: "nearest",
            inline: "nearest",
            behavior: prefersReduced ? "auto" : "smooth",
          });
        }}
        onClick={() => navigate(routes.note(note._id))}
        aria-label={cardLabel}
        aria-describedby={pathId}
      >
        <span className="flex min-h-0 w-full flex-1 flex-col">
          <span className="flex min-w-0 shrink-0 items-center gap-2">
            <span
              className="flex-1 truncate text-base font-semibold leading-[22px] text-text-primary"
              title={title}
            >
              {title}
            </span>
            <HomeNoteStatus status={note.status} />
          </span>
          <span
            className={clsx(
              "mt-1.5 min-h-0 text-[13.5px] font-normal not-italic leading-5 [overflow-wrap:anywhere]",
              tags.length ? "line-clamp-2" : "line-clamp-3",
              "text-text-muted",
              excerpt.kind === "loading" &&
                "h-3 w-2/3 rounded-compact bg-skeleton motion-safe:animate-pulse",
            )}
          >
            {excerpt.text}
          </span>
          {tags.length > 0 && (
            <span className="mt-1.5 flex h-[var(--tag-height)] min-w-0 shrink-0 gap-1.5 overflow-hidden">
              {tags.slice(0, 2).map((tag, index) => (
                <NoteTag key={`${tag}-${index}`} name={tag} className="max-w-[105px]" />
              ))}
              {tags.length > 2 && (
                <span className="shrink-0 py-1 text-xs text-text-muted">+{tags.length - 2}</span>
              )}
            </span>
          )}
          <span className="mt-auto flex min-w-0 shrink-0 items-center gap-1.5 border-t border-border-row/60 pt-2 text-xs leading-4 whitespace-nowrap text-text-muted">
            <Image
              key={avatar}
              src={avatar || ""}
              defaultLink="/default.jpg"
              width={20}
              height={20}
              alt=""
              aria-hidden="true"
              className="size-5 shrink-0 rounded-full object-cover ring-1 ring-border-row"
            />
            {parentTitle && (
              <span title={fullPath} className="flex min-w-0 max-w-[60%] items-center gap-1">
                <FolderClosed aria-hidden="true" className="size-3 shrink-0" />
                <span aria-hidden="true" className="truncate">
                  {parentTitle}
                </span>
                <span id={pathId} className="sr-only">
                  {fullPath}
                </span>
              </span>
            )}
            <span className="ml-auto shrink-0 tabular-nums">{editedTime}</span>
          </span>
        </span>
      </button>
    </li>
  );
}

/**
 * 以相同卡片高度保持加载前后布局稳定。
 * @param props 骨架列表项总数，用于对齐溢出时的卡片宽度。
 * @returns 最近笔记骨架。
 */
export function RecentNoteCardSkeleton({ itemCount }: { itemCount: number }): ReactElement {
  return (
    <li
      aria-hidden="true"
      className={clsx(
        cardWidthClass(itemCount),
        "flex flex-col overflow-hidden rounded-panel border border-border-button bg-surface shadow-[var(--shadow-card)]",
      )}
    >
      <div className="flex flex-1 flex-col px-4 py-3 motion-safe:animate-pulse">
        <div className="h-4 w-3/4 rounded-compact bg-skeleton" />
        <div className="mt-3 h-3.5 rounded-compact bg-skeleton" />
        <div className="mt-1.5 h-3.5 w-2/3 rounded-compact bg-skeleton" />
        <div className="mt-auto flex items-center gap-1.5 border-t border-border-row/60 pt-2">
          <div className="size-5 rounded-full bg-skeleton" />
          <div className="h-3 w-20 rounded-compact bg-skeleton" />
        </div>
      </div>
    </li>
  );
}
