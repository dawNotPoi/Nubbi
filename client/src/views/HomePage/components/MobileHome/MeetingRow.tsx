import type { Meeting } from "@/api/meeting";
import { routes } from "@/utils/routes";
import dayjs from "dayjs";
import { CalendarDays, ChevronRight, Video } from "lucide-react";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";

interface MeetingRowProps {
  meeting: Meeting;
  ongoing: boolean;
}

/**
 * 进行中的会议突出状态，点击整行仍经过会议室的设备准备与入会校验。
 * @param props 会议排期和当前是否在会期内。
 * @returns 能直达会议室的日程行。
 */
export default function MeetingRow({ meeting, ongoing }: MeetingRowProps): ReactElement {
  const Icon = ongoing ? Video : CalendarDays;
  return (
    <Link
      to={routes.meeting(meeting._id)}
      target="_blank"
      rel="noopener noreferrer"
      className="row-feedback flex min-h-[68px] items-center gap-3 px-3 py-2.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-control bg-[var(--entity-meeting-soft)] text-[var(--entity-meeting)]">
        <Icon aria-hidden="true" className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium leading-5">
          {meeting.title || "未命名会议"}
        </span>
        <span className="mt-1 block truncate text-[13px] leading-5 text-text-muted">
          {dayjs(meeting.startTime).format("M月D日 HH:mm")} · {meeting.duration} 分钟
        </span>
      </span>
      {ongoing ? (
        <span className="shrink-0 rounded-compact bg-[var(--status-active-bg)] px-2 py-1 text-xs font-medium text-[var(--status-active-text)]">
          进行中
        </span>
      ) : (
        <ChevronRight aria-hidden="true" className="size-[18px] shrink-0 text-text-subtle" />
      )}
    </Link>
  );
}
