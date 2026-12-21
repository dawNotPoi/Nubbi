import { Button } from "@/components/ui/button";
import { useCreateNoteDialog } from "@/components/note/createNoteDialogContext";
import { authClient } from "@/lib/auth/auth-client";
import { recentNoteAtom } from "@/store/atom/note/noteAtom";
import { routes } from "@/utils/routes";
import { useAtomValue } from "jotai";
import { ChevronLeft, ChevronRight, NotebookPen, RefreshCw, SquarePen } from "lucide-react";
import type { ReactElement } from "react";
import HomeSectionHeader from "../HomeSectionHeader";
import { RecentNoteCard, RecentNoteCardSkeleton } from "./RecentNoteCard";
import { useNoteCarousel } from "./useNoteCarousel";

/**
 * 将当前账号的最近内容排为横向卡片，保留加载、失败和空状态。
 * @returns 最近编辑区域。
 */
export default function RecentNoteList(): ReactElement {
  const { data = [], isPending, isError, isFetching, refetch } = useAtomValue(recentNoteAtom);
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const { openDraft, creating } = useCreateNoteDialog();
  const { ref, previous, next, overflow, scroll } = useNoteCarousel(isPending ? 5 : Math.min(data.length, 5));
  return (
    <section className="@container [--empty-min-height:200px]" aria-labelledby="recent-notes-title">
      <HomeSectionHeader id="recent-notes-title" title="最近笔记" href={routes.noteLib}>
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          icon={<SquarePen aria-hidden="true" />}
          aria-label="新建笔记"
          aria-haspopup="dialog"
          title="新建笔记"
          pressable
          disabled={!user?.id}
          loading={creating}
          onClick={() => openDraft()}
        />
      </HomeSectionHeader>
      {isError ? (
        <div
          role="status"
          className={
            data.length
              ? "mb-4 flex items-center justify-between gap-3 rounded-panel border border-border-row px-4 py-3 text-sm text-text-muted"
              : "workspace-page__empty min-h-[200px] rounded-panel border border-border-button bg-surface"
          }
        >
          <span>
            {data.length ? "刷新失败，仍显示上次内容" : "最近笔记加载失败"}
          </span>
          <Button
            variant="ghost"
            icon={<RefreshCw />}
            loading={isFetching}
            onClick={() => void refetch()}
          >
            重试
          </Button>
        </div>
      ) : null}
      {isPending || data.length > 0 ? (
        <div className="relative min-w-0">
          <ul
            ref={ref}
            id="home-note-carousel"
            aria-label="最近笔记"
            className="flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain scrollbar-none aria-busy:min-h-[200px] aria-busy:items-center [&::-webkit-scrollbar]:hidden"
            aria-busy={isPending}
          >
            {isPending
              ? Array.from({ length: 5 }, (_, index) => <RecentNoteCardSkeleton key={index} />)
              : data
                  .slice(0, 5)
                  .map((note) => (
                    <RecentNoteCard
                      key={note._id}
                      note={note}
                      authorName={user?.name || "我"}
                      authorImage={user?.image || ""}
                    />
                  ))}
          </ul>
          {next ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 h-[196px] w-5 bg-[linear-gradient(to_right,transparent,var(--canvas))]"
            />
          ) : null}
          {overflow && (
            <div className="mt-2 flex justify-end gap-1">
              <Button
                variant="ghost"
                size="icon"
                pressable
                aria-label="上一页笔记"
                aria-controls="home-note-carousel"
                disabled={!previous}
                onClick={() => scroll(-1)}
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                pressable
                aria-label="下一页笔记"
                aria-controls="home-note-carousel"
                disabled={!next}
                onClick={() => scroll(1)}
              >
                <ChevronRight />
              </Button>
            </div>
          )}
        </div>
      ) : !isError ? (
        <div className="overflow-hidden rounded-panel border border-border-button bg-surface">
          <div className="workspace-page__empty min-h-[200px]" role="status">
            <NotebookPen aria-hidden="true" />
            <p>暂无笔记</p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
