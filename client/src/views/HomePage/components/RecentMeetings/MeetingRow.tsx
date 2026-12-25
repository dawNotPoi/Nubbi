import MeetingInvitationButton from "@/components/meeting/MeetingInvitationButton";
import { Button } from "@/components/ui/button";
import { routes } from "@/utils/routes";
import clsx from "clsx";
import dayjs from "dayjs";
import { Lock, Video } from "lucide-react";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import type { AgendaItem } from "../../model/homeAgenda";
import OngoingBadge from "../OngoingBadge";

/**
 * 跨午夜的进行中会议按今天突出显示，时段保留真实起止时间。
 * @param props 当前议程条目和首页时钟。
 * @returns 包含日期、邀请弹窗入口和原生入会链接的会议行。
 */
export default function MeetingRow({ item, now }: { item: AgendaItem; now: number }): ReactElement {
  const { meeting, ongoing } = item;
  const start = dayjs(item.start);
  const today = ongoing || start.isSame(now, "day");
  const title = meeting.title || "未命名会议";
  return (
    <article className="flex min-h-[60px] min-w-0 flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-[9px]">
      <div
        className={clsx(
          "flex size-[42px] shrink-0 flex-col items-center justify-center rounded-control border font-medium tabular-nums",
          today
            ? "border-[var(--brand-border)] bg-[var(--brand-soft)] text-[var(--button-primary-outline-text)]"
            : "border-border-row bg-surface-subtle text-text-muted",
        )}
      >
        <span className="text-[10.5px] leading-[14px]">{today ? "今天" : start.format("M月")}</span>
        <span
          className={clsx(
            "text-[15px] font-semibold leading-[18px]",
            !today && "text-text-primary",
          )}
        >
          {dayjs(today ? now : item.start).format("DD")}
        </span>
      </div>
      <div className="min-w-0 flex-1 @max-[390px]:basis-[65%]">
        <h3 className="flex min-w-0 items-center gap-1.5 text-sm font-medium leading-5">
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
        </h3>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs leading-[18px] text-text-muted tabular-nums">
          {ongoing && <OngoingBadge />}
          <span className="whitespace-nowrap">
            {!today && `周${"日一二三四五六"[start.day()]} · `}
            {start.format("HH:mm")} – {dayjs(item.end).format("HH:mm")}
          </span>
        </p>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-1.5 text-xs [&_.nubbi-button]:text-xs pointer-coarse:[&_.nubbi-button]:min-h-11">
        <MeetingInvitationButton
          id={meeting._id}
          title={meeting.title}
          startTime={meeting.startTime}
          hasPassword={meeting.hasPassword}
          trigger={{
            label: "邀请",
            variant: "ghost",
            size: "xs",
            "aria-label": `邀请参会：${title}`,
          }}
        />
        <Button
          variant={ongoing ? "primary" : "primary-outline"}
          size="xs"
          className="gap-1.5"
          asChild
        >
          <Link
            to={routes.meeting(meeting._id)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`进入会议：${title}（在新标签页打开）`}
          >
            <Video aria-hidden="true" />
            进入会议
          </Link>
        </Button>
      </div>
    </article>
  );
}
