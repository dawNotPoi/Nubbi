import MobileIconSlot from "@/components/layout/mobile/MobileIconSlot";
import { routes } from "@/utils/routes";
import dayjs from "dayjs";
import { CalendarDays, ChevronRight, Lock, Video } from "lucide-react";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import type { AgendaItem } from "../../model/homeAgenda";
import OngoingBadge from "../OngoingBadge";

/**
 * @param props 未置顶的议程条目与首页时钟。
 * @returns 保留密码与进行中提示的整行入会链接。
 */
export default function MeetingRow({ item, now }: { item: AgendaItem; now: number }): ReactElement {
  const { meeting, ongoing } = item;
  const Icon = ongoing ? Video : CalendarDays;
  const start = dayjs(item.start);
  const title = meeting.title || "未命名会议";
  return (
    <Link
      to={routes.meeting(meeting._id)}
      state={{ mobileReturnTo: routes.home }}
      target="_blank"
      rel="noopener noreferrer"
      className="row-feedback flex min-h-[60px] items-center gap-2.5 px-3 py-2 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus-border motion-safe:transition-colors"
    >
      <MobileIconSlot>
        <Icon />
      </MobileIconSlot>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-sm font-medium leading-5">
          <span className="truncate" title={title}>
            {title}
          </span>
          {meeting.hasPassword && (
            <Lock
              role="img"
              aria-label="需要入会密码"
              className="size-3 shrink-0 text-text-muted"
            />
          )}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs leading-[18px] text-text-muted tabular-nums">
          {ongoing && <OngoingBadge />}
          <span>
            {!ongoing && (start.isSame(now, "day") ? "今天 · " : `${start.format("M月D日")} · `)}
            {start.format("HH:mm")} – {dayjs(item.end).format("HH:mm")}
          </span>
        </span>
      </span>
      {ongoing ? (
        <span className="nubbi-button-primary shrink-0 rounded-compact px-2.5 py-1 text-xs font-medium">
          进入
        </span>
      ) : (
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-text-muted" />
      )}
      <span className="sr-only">（在新标签页打开）</span>
    </Link>
  );
}
