import type { Meeting } from "@/api/meeting";
import { isMeetingEnded } from "@/components/meeting/access";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { Ellipsis, Link2, LockKeyhole, Trash2, Video } from "lucide-react";
import type { ReactElement } from "react";
import { meetingStart, type MeetingActionHandler } from "../../model/meetingAgenda";

type MeetingRowProps = {
  meeting: Meeting;
  isHost: boolean;
  now: number;
  mobile: boolean;
  onAction: MeetingActionHandler;
};

/**
 * @param props 会议信息、权限、显示模式与操作入口。
 * @returns 日期分组中的一行议程。
 */
export function MeetingCard({
  meeting,
  isHost,
  now,
  mobile,
  onAction,
}: MeetingRowProps): ReactElement {
  const start = meetingStart(meeting);
  const end = start.add(meeting.duration, "minute");
  const ended = isMeetingEnded(meeting, now);
  const inProgress = !ended && start.valueOf() <= now;
  const title = meeting.title || "未命名会议";
  const meta = (
    <span className="meeting-meta">
      {inProgress && <span className="meeting-live">进行中</span>}
      <span>{meeting.duration} 分钟</span>
      {isHost && <span>我主持</span>}
      {meeting.hasPassword && (
        <span>
          <LockKeyhole size={12} aria-hidden="true" />
          需密码
        </span>
      )}
      {ended && <span>已结束</span>}
    </span>
  );
  return (
    <article className="meeting-row">
      {mobile ? (
        <button
          type="button"
          className="meeting-row-copy"
          aria-haspopup="dialog"
          onClick={() => onAction("detail", meeting)}
        >
          <span className="meeting-name">{title}</span>
          {meta}
        </button>
      ) : (
        <div className="meeting-row-copy">
          <button type="button" className="meeting-name" onClick={() => onAction("detail", meeting)}>
            {title}
          </button>
          {meta}
        </div>
      )}
      <div className="meeting-times">
        <time dateTime={start.toISOString()}>{start.format("HH:mm")}</time>
        <span aria-hidden="true">–</span>
        <time dateTime={end.toISOString()}>
          {!end.isSame(start, "day") && <small>次日 </small>}
          {end.format("HH:mm")}
        </time>
      </div>
      <div className="meeting-row-actions">
        {!ended && (
          <Button
            variant="primary-outline"
            size="lg"
            icon={!mobile && <Video aria-hidden="true" />}
            onClick={() => onAction("join", meeting)}
          >
            进入会议
          </Button>
        )}
        {ended && isHost && (
          <Button
            variant={mobile ? "outline" : "ghost"}
            onClick={() => onAction("comments", meeting)}
          >
            查看评论
          </Button>
        )}
        {mobile ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={title + "的操作"}
            aria-haspopup="dialog"
            onClick={() => onAction("detail", meeting)}
          >
            <Ellipsis aria-hidden="true" />
          </Button>
        ) : (
          <>
            {ended && !isHost && (
              <Button variant="ghost" onClick={() => onAction("detail", meeting)}>
                查看详情
              </Button>
            )}
            {!ended && (
              <Button
                variant="ghost"
                size="sm"
                aria-label={"邀请参会：" + title}
                onClick={() => onAction("invite", meeting)}
              >
                <Link2 aria-hidden="true" />
                邀请
              </Button>
            )}
            {isHost && (
              <Tooltip content="删除会议">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={"删除会议：" + title}
                  onClick={() => onAction("delete", meeting)}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </Tooltip>
            )}
          </>
        )}
      </div>
    </article>
  );
}
