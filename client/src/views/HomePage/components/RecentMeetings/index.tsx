import { Button } from "@/components/ui/button";
import { recentMeetingsAtom } from "@/store/atom/meetingAtom";
import { routes } from "@/utils/routes";
import dayjs from "dayjs";
import { useAtomValue } from "jotai";
import { CalendarOff, Video } from "lucide-react";
import { useMemo, type ReactElement } from "react";
import HomeSectionHeader from "../HomeSectionHeader";
import { MeetingRow } from "./MeetingRow";

type RecentMeetingsProps = {
  timestamp: number;
  onCreateMeeting: () => void;
};

/**
 * 筛选近期仍可参加的会议，创建弹窗由首页统一管理。
 * @param props 首页提供的创建会议入口。
 * @returns 近期会议卡片及其加载、失败或空状态。
 */
export default function RecentMeetings({
  timestamp,
  onCreateMeeting,
}: RecentMeetingsProps): ReactElement {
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

  return (
    <section
      aria-labelledby="recent-meetings-title"
      className="@container min-w-0 [--empty-min-height:200px]"
    >
      <HomeSectionHeader id="recent-meetings-title" title="近期会议" href={routes.meetings}>
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          icon={<Video aria-hidden="true" />}
          aria-label="创建会议"
          aria-haspopup="dialog"
          title="创建会议"
          pressable
          onClick={onCreateMeeting}
        />
      </HomeSectionHeader>
      <div className="overflow-hidden rounded-panel border border-border-button bg-surface">
        {isError && (
          <div
            role="status"
            className={
              upcomingWeekMeetings.length
                ? "flex items-center justify-between gap-3 border-b border-border-row px-5 py-2 text-sm text-text-muted"
                : "workspace-page__empty min-h-[200px]"
            }
          >
            <span>
              {upcomingWeekMeetings.length ? "刷新失败，仍显示上次内容" : "近期会议加载失败"}
            </span>
            <Button variant="ghost" loading={isFetching} onClick={() => void refetch()}>
              重试
            </Button>
          </div>
        )}
        {isPending ? (
          <div
            role="status"
            className="flex min-h-[200px] items-center justify-center gap-3 p-5 text-sm text-text-muted"
          >
            <span
              aria-hidden="true"
              className="size-10 animate-pulse rounded-control bg-bg-selected motion-reduce:animate-none"
            />
            加载中…
          </div>
        ) : upcomingWeekMeetings.length > 0 ? (
          <div className="divide-y divide-border-row">
            {upcomingWeekMeetings.map((meeting) => (
              <MeetingRow key={meeting._id} meeting={meeting} />
            ))}
          </div>
        ) : !isError ? (
          <div className="workspace-page__empty min-h-[200px]" role="status">
            <CalendarOff aria-hidden="true" />
            <p>近期暂无会议</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
