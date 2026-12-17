import { Button } from "@/components/ui/button";
import CreateNoteDialog from "@/components/note/CreateNoteDialog";
import { authClient } from "@/lib/auth/auth-client";
import { recentNoteAtom } from "@/store/atom/note/noteAtom";
import { routes } from "@/utils/routes";
import { useAtomValue } from "jotai";
import { ChevronLeft, ChevronRight, RefreshCw, SquarePen } from "lucide-react";
import type { ReactElement } from "react";
import { useNavigate } from "react-router-dom";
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
  const navigate = useNavigate();
  const { ref, previous, next, scroll } = useNoteCarousel(isPending ? 5 : Math.min(data.length, 5));
  return (
    <section className="@container" aria-labelledby="recent-notes-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="recent-notes-title" className="text-sm font-semibold">
          最近笔记
        </h2>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="text-text-muted"
            onClick={() => navigate(routes.noteLib)}
          >
            查看全部
          </Button>
          <CreateNoteDialog
            renderTrigger={(openDraft, creating) => (
              <Button
                variant="ghost"
                size="icon-sm"
                icon={<SquarePen aria-hidden="true" />}
                aria-label="新建笔记"
                aria-haspopup="dialog"
                title="新建笔记"
                pressable
                disabled={!user?.id}
                loading={creating}
                onClick={openDraft}
              />
            )}
          />
        </div>
      </div>
      {isError ? (
        <div
          role="status"
          className="mb-4 flex items-center justify-between gap-3 rounded-panel border border-border-row px-4 py-3 text-sm text-text-muted"
        >
          <span>
            {data.length ? "最近内容更新失败，仍显示上次内容。" : "暂时无法加载最近笔记。"}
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
            className="flex snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain py-1 scrollbar-none [&::-webkit-scrollbar]:hidden"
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
              className="pointer-events-none absolute top-1 right-0 h-[236px] w-14 bg-[linear-gradient(to_right,transparent,var(--canvas))]"
            />
          ) : null}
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
        </div>
      ) : !isError ? (
        <div className="rounded-panel border border-dashed border-border-button bg-bg-panel px-6 py-10">
          <p className="text-sm font-medium">从一个想法开始</p>
          <p className="mt-2 text-sm text-text-muted">点击右上角的铅笔图标，写下你的第一篇内容。</p>
        </div>
      ) : null}
    </section>
  );
}
