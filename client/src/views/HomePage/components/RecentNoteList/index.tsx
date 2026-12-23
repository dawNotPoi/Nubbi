import { Button } from "@/components/ui/button";
import { recentNoteAtom } from "@/store/atom/note/noteAtom";
import { routes } from "@/utils/routes";
import clsx from "clsx";
import { useAtomValue } from "jotai";
import { RefreshCw } from "lucide-react";
import type { ReactElement } from "react";
import HomeSectionHeader from "../HomeSectionHeader";
import HomeSectionStatus from "../HomeSectionStatus";
import { RecentNoteCard, RecentNoteCardSkeleton } from "./RecentNoteCard";
import { useNoteCarousel } from "./useNoteCarousel";

const RECENT_NOTE_LIMIT = 5;

/**
 * 将当前账号的最近内容排为可拖拽横向滚动的卡片带，保留加载、失败和空状态。
 * @returns 最近编辑区域。
 */
export default function RecentNoteList(): ReactElement {
  const { data = [], isPending, isError, isFetching, refetch } = useAtomValue(recentNoteAtom);
  const notes = data.slice(0, RECENT_NOTE_LIMIT);
  const itemCount = isPending ? RECENT_NOTE_LIMIT : notes.length;
  const { ref, overflow, dragging, handlers } = useNoteCarousel(itemCount);
  const retryButton = isError && (
    <Button
      variant="ghost"
      icon={notes.length > 0 ? <RefreshCw /> : undefined}
      loading={isFetching}
      onClick={() => void refetch()}
    >
      重试
    </Button>
  );

  return (
    <section className="@container" aria-labelledby="recent-notes-title">
      <HomeSectionHeader id="recent-notes-title" title="最近笔记" href={routes.noteLib} />
      {itemCount > 0 ? (
        <>
          {retryButton && (
            <div
              role="status"
              className="mb-4 flex items-center justify-between gap-3 rounded-panel border border-border-row px-4 py-3 text-sm text-text-muted"
            >
              <span>刷新失败，仍显示上次内容</span>
              {retryButton}
            </div>
          )}
          <div className="flex min-w-0 flex-col [--note-card-height:160px]">
            {/* 仅在纵向预留悬停上浮与投影空间，水平严格贴齐分区左右边界，自由拖滚配合平滑透明渐变遮罩。 */}
            <ul
              ref={ref}
              id="home-note-carousel"
              aria-label="最近笔记"
              aria-busy={isPending}
              className={clsx(
                "-my-3 flex gap-4 overflow-x-auto overscroll-x-contain py-3 scrollbar-none [&::-webkit-scrollbar]:hidden",
                dragging && "select-none cursor-grabbing [&_*]:cursor-grabbing",
                !dragging && overflow && "cursor-grab",
              )}
              {...handlers}
            >
              {isPending
                ? Array.from({ length: RECENT_NOTE_LIMIT }, (_, index) => (
                    <RecentNoteCardSkeleton key={index} itemCount={itemCount} />
                  ))
                : notes.map((note) => (
                    <RecentNoteCard key={note._id} note={note} itemCount={itemCount} />
                  ))}
            </ul>
          </div>
        </>
      ) : (
        <HomeSectionStatus>
          {isError ? "最近笔记加载失败" : "暂无笔记"}
          {retryButton}
        </HomeSectionStatus>
      )}
    </section>
  );
}
