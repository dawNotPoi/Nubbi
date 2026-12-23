import { getNoteAncestors, type Note } from "@/api/note";
import { NoteTag } from "@/components/note/NoteTag";
import Image from "@/components/ui/image";
import { authClient } from "@/lib/auth/auth-client";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { noteKeys } from "@/lib/note/keys";
import { formatNoteEditedTime } from "@/lib/note/library";
import { routes } from "@/utils/routes";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { FolderClosed } from "lucide-react";
import type { ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import { useNoteExcerpt } from "../../hooks/useNoteExcerpt";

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
    count > 3 ? "@[800px]:w-[calc((100%_-_104px)/3)]" : "@[800px]:w-[calc((100%_-_32px)/3)]",
  );

/**
 * 以标题、摘录和标签预览笔记，底部显示当前头像、可用的父级目录与编辑时间。
 * @param props 最近编辑的笔记摘要与当前列表项数量。
 * @returns 最近笔记卡片。
 */
export function RecentNoteCard({ note, itemCount }: { note: Note; itemCount: number }): ReactElement {
  const navigate = useNavigate();
  const { data: session } = authClient.useSession();
  const owner = session?.user.id ?? "";
  const title = normalizeNoteTitle(note.title);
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
          "relative flex size-full flex-col overflow-hidden rounded-control border border-border-button bg-surface px-4 py-3 text-left",
          "shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-[var(--shadow-xs)]",
          "transition-[border-color,box-shadow,translate,scale] duration-150 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-[0_6px_18px_-6px_rgba(15,23,42,0.09)]",
          "focus-visible:bg-control-focus focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring",
          "motion-safe:active:scale-[var(--press-scale-row)] motion-reduce:transition-none motion-reduce:hover:translate-y-0",
        )}
        onClick={() => navigate(routes.note(note._id))}
        aria-label={`打开笔记：${title}`}
        aria-describedby={pathId}
      >
        <span className="flex min-h-0 w-full flex-1 flex-col">
          <span
            className="shrink-0 truncate text-base font-semibold leading-[22px] text-text-primary"
            title={title}
          >
            {title}
          </span>
          <span
            className={clsx(
              "mt-1.5 min-h-0 text-[13.5px] font-normal not-italic leading-5 [overflow-wrap:anywhere]",
              tags.length ? "line-clamp-2" : "line-clamp-3",
              excerpt.kind === "content" ? "text-text-muted" : "text-text-subtle",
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
          <span className="mt-auto flex min-w-0 shrink-0 items-center gap-1.5 border-t border-border-row/60 pt-2 text-xs leading-4 whitespace-nowrap text-text-subtle">
            <Image
              key={session?.user.image}
              src={session?.user.image || ""}
              defaultLink="/default.jpg"
              alt=""
              aria-hidden="true"
              className="size-5 shrink-0 rounded-full object-cover ring-1 ring-border-row"
            />
            {parentTitle && (
              <>
                <span title={fullPath} className="flex min-w-0 max-w-[60%] items-center gap-1">
                  <FolderClosed aria-hidden="true" className="size-3 shrink-0" />
                  <span aria-hidden="true" className="truncate">
                    {parentTitle}
                  </span>
                  <span id={pathId} className="sr-only">
                    {fullPath}
                  </span>
                </span>
                <span aria-hidden="true" className="shrink-0">
                  ·
                </span>
              </>
            )}
            <span className="shrink-0">{formatNoteEditedTime(note)}</span>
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
        "flex flex-col overflow-hidden rounded-control border border-border-button bg-surface",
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
