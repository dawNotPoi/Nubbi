import { Button } from "@/components/ui/button";
import { recentMeetingsAtom } from "@/store/atom/meetingAtom";
import { routes } from "@/utils/routes";
import dayjs from "dayjs";
import { useAtomValue } from "jotai";
import { CalendarOff, Video } from "lucide-react";
import { useMemo, type ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import { MeetingRow } from "./MeetingRow";

type RecentMeetingsProps = {
  onCreateMeeting: () => void;
};

/**
 * 筛选近期仍可参加的会议，创建弹窗由首页统一管理。
 * @param props 首页提供的创建会议入口。
 * @returns 近期会议卡片及其加载、失败或空状态。
 */
export default function RecentMeetings({ onCreateMeeting }: RecentMeetingsProps): ReactElement {
  const {
    data: meetings,
    isPending,
    isError,
    isFetching,
    refetch,
  } = useAtomValue(recentMeetingsAtom);
  const navigate = useNavigate();
  const upcomingWeekMeetings = useMemo(() => {
    const now = dayjs();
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
  }, [meetings]);

  return (
    <section
      aria-labelledby="recent-meetings-title"
      className="@container min-w-0 overflow-hidden rounded-panel border border-border-button bg-surface"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-2">
        <h2 id="recent-meetings-title" className="text-sm font-semibold">
          近期会议
        </h2>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-text-muted"
            onClick={() => navigate(routes.meetings)}
          >
            查看全部
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-text-muted"
            icon={<Video />}
            onClick={onCreateMeeting}
          >
            创建会议
          </Button>
        </div>
      </div>
      {isPending ? (
        <div
          role="status"
          className="flex min-h-[180px] items-center justify-center gap-3 p-5 text-sm text-text-muted"
        >
          <span
            aria-hidden="true"
            className="size-10 animate-pulse rounded-control bg-bg-selected motion-reduce:animate-none"
          />
          正在加载近期会议…
        </div>
      ) : isError ? (
        <div
          role="status"
          className="flex min-h-[180px] flex-col items-center justify-center gap-3 p-5 text-sm text-text-muted"
        >
          <span>暂时无法加载近期会议</span>
          <Button variant="outline" loading={isFetching} onClick={() => void refetch()}>
            重新加载
          </Button>
        </div>
      ) : upcomingWeekMeetings.length > 0 ? (
        <div className="divide-y divide-border-row">
          {upcomingWeekMeetings.map((meeting) => (
            <MeetingRow key={meeting._id} meeting={meeting} />
          ))}
        </div>
      ) : (
        <div className="flex min-h-[180px] flex-col items-center justify-center gap-3 px-6 py-7 text-center">
          <span className="grid size-9 shrink-0 place-items-center rounded-control bg-bg-hover text-text-muted">
            <CalendarOff className="size-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-medium">未来一周暂无会议</p>
            <p className="mt-1.5 text-xs text-text-muted">创建一场会议，开始新的讨论。</p>
          </div>
        </div>
      )}
    </section>
  );
}
