import { routes } from "@/utils/routes";
import clsx from "clsx";
import { SquarePen } from "lucide-react";
import type { ReactElement } from "react";
import type { HomeController } from "../../hooks/useHomeController";
import HomeEmptyTile from "../HomeEmptyTile";
import HomeRefreshAlert from "../HomeRefreshAlert";
import HomeSectionHeader from "../HomeSectionHeader";
import { RecentNoteCard, RecentNoteCardSkeleton } from "./RecentNoteCard";
import { useNoteCarousel } from "./useNoteCarousel";

/**
 * @param props 当前账号、头像和最近笔记分区状态。
 * @returns 可触摸滚动、鼠标拖拽与键盘聚焦的笔记卡片带。
 */
export default function RecentNoteList({
  notes,
  owner,
  avatar,
}: Pick<HomeController, "notes" | "owner" | "avatar">): ReactElement {
  const { items, loading, retry, retrying } = notes;
  const itemCount = loading ? 3 : items.length;
  const { ref, overflow, dragging, handlers } = useNoteCarousel(itemCount);
  return (
    <section className="@container min-w-0" aria-labelledby="recent-notes-title">
      <HomeSectionHeader
        id="recent-notes-title"
        title="最近笔记"
        href={items.length ? routes.noteLib : undefined}
      />
      {itemCount ? (
        <div className="flex min-w-0 flex-col [--note-card-height:160px]">
          <HomeRefreshAlert title="最近笔记" retry={retry} retrying={retrying} />
          {loading && (
            <span className="sr-only" role="status">
              正在加载最近笔记…
            </span>
          )}
          {/* 纵向保留悬停阴影和焦点环，横向滚入时避开渐隐区域。 */}
          <ul
            ref={ref}
            id="home-note-carousel"
            aria-label="最近笔记"
            aria-busy={loading}
            className={clsx(
              "-my-3 flex gap-4 overflow-x-auto overscroll-x-contain scroll-px-[72px] py-3 scrollbar-none [&::-webkit-scrollbar]:hidden",
              dragging && "cursor-grabbing select-none [&_*]:cursor-grabbing",
              !dragging && overflow && "cursor-grab",
            )}
            {...handlers}
          >
            {loading
              ? Array.from({ length: itemCount }, (_, index) => (
                  <RecentNoteCardSkeleton key={index} itemCount={itemCount} />
                ))
              : items.map((note) => (
                  <RecentNoteCard
                    key={note._id}
                    note={note}
                    owner={owner}
                    avatar={avatar}
                    itemCount={itemCount}
                  />
                ))}
          </ul>
        </div>
      ) : (
        <HomeEmptyTile
          icon={SquarePen}
          title="最近笔记"
          emptyText="暂无最近笔记"
          description="点击「新建笔记」开始记录，保存后会显示在这里。"
          retry={retry}
          retrying={retrying}
        />
      )}
    </section>
  );
}
