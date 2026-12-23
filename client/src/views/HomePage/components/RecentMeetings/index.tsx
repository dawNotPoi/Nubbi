import { Button } from "@/components/ui/button";
import { recentMeetingsAtom } from "@/store/atom/meetingAtom";
import { routes } from "@/utils/routes";
import dayjs from "dayjs";
import { useAtomValue } from "jotai";
import { useMemo, type ReactElement } from "react";
import HomeSectionHeader from "../HomeSectionHeader";
import HomeSectionStatus from "../HomeSectionStatus";
import { MeetingRow } from "./MeetingRow";

type RecentMeetingsProps = {
  timestamp: number;
};

/**
 * 按首页时钟筛选近期仍可参加的会议。
 * @param props 首页共用的当前时间戳。
 * @returns 近期会议列表及其加载、失败或空状态。
 */
export default function RecentMeetings({ timestamp }: RecentMeetingsProps): ReactElement {
  const {
    data: meetings,
    isPending,
    isError,
    isFetching,
    refetch,
  } = useAtomValue(recentMeetingsAtom);
  const upcomingWeekMeetings = useMemo(() => {
    const now = dayjs(timestamp);
    const windowStart = now.startOf("day");
    const windowEnd = windowStart.add(7, "day").endOf("day");

    return (meetings || [])
      .filter((meeting) => {
        const start = dayjs(meeting.startTime);
        const end = start.add(meeting.duration, "minute");
        return (
          start.isValid() &&
          !meeting.endedAt &&
          end.isAfter(now) &&
          !start.isBefore(windowStart) &&
          !start.isAfter(windowEnd)
        );
      })
      .sort((left, right) => dayjs(left.startTime).valueOf() - dayjs(right.startTime).valueOf());
  }, [meetings, timestamp]);
  const retryButton = isError && (
    <Button variant="ghost" loading={isFetching} onClick={() => void refetch()}>
      重试
    </Button>
  );

  return (
    <section aria-labelledby="recent-meetings-title" className="@container min-w-0">
      <HomeSectionHeader id="recent-meetings-title" title="近期会议" href={routes.meetings} />
      {isPending ? (
        <HomeSectionStatus>
          <span
            aria-hidden="true"
            className="size-10 animate-pulse rounded-control bg-bg-selected motion-reduce:animate-none"
          />
          加载中…
        </HomeSectionStatus>
      ) : upcomingWeekMeetings.length > 0 ? (
        <div className="overflow-hidden rounded-panel border border-border-button bg-surface">
          {retryButton && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 border-b border-border-row px-4 py-2 text-sm text-text-muted"
            >
              <span>刷新失败，仍显示上次内容</span>
              {retryButton}
            </div>
          )}
          <div className="divide-y divide-border-row">
            {upcomingWeekMeetings.map((meeting) => (
              <MeetingRow key={meeting._id} meeting={meeting} />
            ))}
          </div>
        </div>
      ) : (
        <HomeSectionStatus>
          {isError ? "近期会议加载失败" : "近期暂无会议"}
          {retryButton}
        </HomeSectionStatus>
      )}
    </section>
  );
}
