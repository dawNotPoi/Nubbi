import { getTagStyle } from "@/lib/note/tag-style";
import { getNoteDetail, type Note } from "@/api/note";
import { useQuery } from "@tanstack/react-query";
import { noteKeys } from "@/lib/note/keys";
import { authClient } from "@/lib/auth/auth-client";
import { noteExcerpt } from "./noteExcerpt";
import Image from "@/components/ui/image";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { formatNoteEditedTime } from "@/lib/note/library";
import { routes } from "@/utils/routes";
import type { ReactElement } from "react";
import { useNavigate } from "react-router-dom";

/** 当前账号笔记卡片所需的作者展示资料。 */
interface RecentNoteCardProps {
  note: Note;
  authorName: string;
  authorImage: string;
}

/**
 * 纸面卡片以标题和作者头像呈现内容，整卡支持键盘打开。
 * @param props 笔记与当前账号作者资料。
 * @returns 最近笔记卡片。
 */
export function RecentNoteCard({ note, authorName, authorImage }: RecentNoteCardProps): ReactElement {
  const navigate = useNavigate();
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const { data, isPending, isError } = useQuery({
    queryKey: noteKeys.detail(user?.id || "", note._id),
    queryFn: async () => (await getNoteDetail(note._id)).data,
    enabled: Boolean(user?.id),
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });
  const excerpt = noteExcerpt(data?.content || "", note.title);

  return (
    <li className="w-[304px] shrink-0 snap-start">
      <button
        type="button"
        className="flex h-[236px] w-full flex-col overflow-hidden rounded-control border border-border-row bg-surface p-5 text-left transition-colors hover:border-border-button-hover hover:bg-bg-hover active:bg-bg-selected focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring motion-reduce:transition-none"
        onClick={() => navigate(routes.note(note._id))}
        aria-label={`打开笔记：${normalizeNoteTitle(note.title)}`}
      >
        <span className="flex min-h-0 w-full flex-1 flex-col">
          <span className="line-clamp-2 min-h-12 break-words text-base font-medium leading-6 text-text-primary [overflow-wrap:anywhere]" title={normalizeNoteTitle(note.title)}>
            {normalizeNoteTitle(note.title)}
          </span>
          <span className="mt-2 min-h-12 line-clamp-2 text-sm leading-6 text-text-muted [overflow-wrap:anywhere]">
            {isPending ? "正在读取内容…" : isError ? "打开笔记查看内容" : excerpt || "还没有正文，继续写下你的想法"}
          </span>
          <span className="mt-4 flex h-6 min-w-0 gap-1.5 overflow-hidden">
            {(note.tags || []).slice(0, 2).map((tag, index) => (
              <span key={`${tag}-${index}`} title={tag} className={`max-w-[105px] truncate rounded-compact px-2 py-1 text-xs leading-4 ${getTagStyle(tag)}`}>{tag}</span>
            ))}
            {note.tags?.length > 2 ? <span className="shrink-0 py-1 text-xs text-text-muted">+{note.tags.length - 2}</span> : null}
          </span>
          <span className="mt-auto flex items-center gap-2 pt-4 text-xs text-text-muted">
            <Image className="size-5 shrink-0 rounded-full object-cover" src={authorImage} defaultLink="/default.jpg" alt="" />
            <span className="min-w-0 flex-1 truncate">{authorName}</span>
            <span className="shrink-0">{formatNoteEditedTime(note)}</span>
          </span>
        </span>
      </button>
    </li>
  );
}

/**
 * 以相同卡片高度保持加载前后布局稳定。
 * @returns 最近笔记骨架。
 */
export function RecentNoteCardSkeleton(): ReactElement {
  return (
    <li aria-hidden="true" className="flex h-[236px] w-[304px] shrink-0 snap-start flex-col overflow-hidden rounded-control border border-border-row bg-surface">
      <div className="flex flex-1 flex-col p-5">
        <div className="h-4 w-3/4 animate-pulse rounded-compact bg-skeleton motion-reduce:animate-none" />
        <div className="mt-2 h-4 w-1/2 animate-pulse rounded-compact bg-skeleton motion-reduce:animate-none" />
        <div className="mt-auto h-5 w-24 animate-pulse rounded-compact bg-skeleton motion-reduce:animate-none" />
      </div>
    </li>
  );
}
