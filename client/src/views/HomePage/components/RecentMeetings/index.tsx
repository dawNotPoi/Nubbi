import { routes } from "@/utils/routes";
import { CalendarDays } from "lucide-react";
import type { ReactElement } from "react";
import type { HomeController } from "../../hooks/useHomeController";
import HomeEmptyTile from "../HomeEmptyTile";
import HomeRefreshAlert from "../HomeRefreshAlert";
import HomeSectionHeader from "../HomeSectionHeader";
import MeetingRow from "./MeetingRow";

function MeetingSkeleton(): ReactElement {
  return (
    <div
      aria-hidden="true"
      className="flex min-h-[60px] items-center gap-3 px-3.5 py-[9px] motion-safe:animate-pulse"
    >
      <span className="size-[42px] shrink-0 rounded-control bg-skeleton" />
      <span className="flex flex-1 flex-col gap-1.5">
        <span className="h-3.5 w-2/3 rounded-compact bg-skeleton" />
        <span className="h-3 w-2/5 rounded-compact bg-skeleton" />
      </span>
      <span className="h-7 w-20 rounded-compact bg-skeleton" />
    </div>
  );
}

/**
 * @param props 控制器筛选后的可见议程与统一时钟。
 * @returns 近期会议面板与首次加载、空态或失败反馈。
 */
export default function RecentMeetings({
  meetings,
  now,
}: Pick<HomeController, "meetings" | "now">): ReactElement {
  const { items, loading, retry, retrying } = meetings;
  return (
    <section aria-labelledby="recent-meetings-title" className="@container flex min-w-0 flex-col">
      <HomeSectionHeader
        id="recent-meetings-title"
        title="近期会议"
        href={items.length ? routes.meetings : undefined}
      />
      {loading && (
        <span role="status" className="sr-only">
          正在加载近期会议…
        </span>
      )}
      {loading || items.length ? (
        <div className="flex flex-1 flex-col overflow-hidden rounded-panel border border-border-button bg-surface shadow-[var(--shadow-card)]">
          <div className="-mb-px divide-y divide-border-row border-b border-border-row">
            <HomeRefreshAlert title="近期会议" retry={retry} retrying={retrying} />
            {loading ? (
              <>
                <MeetingSkeleton />
                <MeetingSkeleton />
                <MeetingSkeleton />
              </>
            ) : (
              items.map((item) => <MeetingRow key={item.meeting._id} item={item} now={now} />)
            )}
          </div>
        </div>
      ) : (
        <HomeEmptyTile
          icon={CalendarDays}
          title="近期会议"
          emptyText="近期暂无会议"
          description="创建会议后，这里会显示会议安排。"
          retry={retry}
          retrying={retrying}
          className="flex-1"
          centered
        />
      )}
    </section>
  );
}
