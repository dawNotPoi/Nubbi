import type { Meeting } from "@/api/meeting";
import MeetingInvitationButton from "@/components/meeting/MeetingInvitationButton";
import { Button } from "@/components/ui/button";
import { routes } from "@/utils/routes";
import dayjs from "dayjs";
import { Video } from "lucide-react";
import type { ReactElement } from "react";
import { useNavigate } from "react-router-dom";

const WEEKDAY_LABELS = [
  "星期日",
  "星期一",
  "星期二",
  "星期三",
  "星期四",
  "星期五",
  "星期六",
] as const;

/**
 * 以本地时间展示会议日程，复用邀请和入会入口。
 * @param props 当前行的会议信息。
 * @returns 包含日期、时段和参会操作的列表行。
 */
export function MeetingRow({ meeting }: { meeting: Meeting }): ReactElement {
  const navigate = useNavigate();
  const start = dayjs(meeting.startTime);
  const end = start.add(meeting.duration, "minute");
  return (
    <article className="flex min-w-0 flex-wrap items-center gap-5 px-5 py-4 transition-colors hover:bg-row-hover focus-within:bg-row-hover motion-reduce:transition-none">
      <div className="flex w-14 shrink-0 flex-col items-center rounded-control bg-bg-panel py-2 text-text-muted">
        <span className="text-xs">{start.format("M月")}</span>
        <span className="text-2xl font-semibold leading-8 text-text-primary">
          {start.format("DD")}
        </span>
      </div>
      <div className="min-w-[160px] flex-1">
        <h3 className="truncate text-base font-medium leading-6" title={meeting.title}>
          {meeting.title || "未命名会议"}
        </h3>
        <p className="mt-1 text-xs leading-5 text-text-muted">
          {WEEKDAY_LABELS[start.day()]} · {start.format("HH:mm")} – {end.format("HH:mm")}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <MeetingInvitationButton
          id={meeting._id}
          title={meeting.title}
          startTime={meeting.startTime}
          hasPassword={meeting.hasPassword}
        />
        <Button
          variant="primary-outline"
          icon={<Video aria-hidden="true" />}
          onClick={() => navigate(routes.meeting(meeting._id))}
        >
          进入会议
        </Button>
      </div>
    </article>
  );
}
