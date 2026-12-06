import type { MeetingType } from "@/api/meeting";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Ellipsis, Info, Link2, LockKeyhole, Trash2, Video } from "lucide-react";
import type { ReactElement } from "react";
import { meetingStart, type MeetingActionHandler } from "../../model/meeting-manage";

type MeetingRowProps = { meeting: MeetingType; isHost: boolean; ended: boolean; mobile: boolean; onAction: MeetingActionHandler };

/** @param props 会议信息、权限、显示模式与操作入口。@returns 日期分组中的一行议程。 */
export function MeetingCard({ meeting, isHost, ended, mobile, onAction }: MeetingRowProps): ReactElement {
  const start = meetingStart(meeting);
  const end = start.add(meeting.duration, "minute");
  const title = meeting.title || "未命名会议";
  return <article className="meeting-row">
    <span className="meeting-row-icon" aria-hidden="true"><Video size={17} /></span>
    <div className="meeting-row-copy">
      <button type="button" className="meeting-name" onClick={() => onAction("detail", meeting)}>{title}</button>
      <div className="meeting-meta"><span>{meeting.duration} 分钟</span>{isHost && <span>我主持</span>}
        {meeting.hasPassword && <span><LockKeyhole size={12} />需密码</span>}{ended && <span>已结束</span>}</div>
    </div>
    <div className="meeting-times"><time dateTime={start.toISOString()}>{start.format("HH:mm")}</time><span aria-hidden="true">–</span>
      <time dateTime={end.toISOString()}>{!end.isSame(start, "day") && <small>次日 </small>}{end.format("HH:mm")}</time></div>
    <div className="meeting-row-actions">
      {!ended && <Button variant="outline" onClick={() => onAction("join", meeting)}>进入会议</Button>}
      {ended && isHost && <Button variant="outline" onClick={() => onAction("comments", meeting)}>查看评论</Button>}
      {mobile ? <Button variant="ghost" size="icon" aria-label={title + "的操作"} onClick={() => onAction("detail", meeting)}><Ellipsis /></Button> :
        <DropdownMenu modal={false}><DropdownMenuTrigger aria-label={title + "的操作"} render={<Button variant="ghost" size="icon" />}><Ellipsis /></DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-40">
            <DropdownMenuItem onClick={() => onAction("detail", meeting)}><Info />会议详情</DropdownMenuItem>
            {!ended && <DropdownMenuItem onClick={() => onAction("invite", meeting)}><Link2 />邀请参会</DropdownMenuItem>}
            {isHost && <DropdownMenuItem destructive onClick={() => onAction("delete", meeting)}><Trash2 />删除会议</DropdownMenuItem>}
          </DropdownMenuContent></DropdownMenu>}
    </div>
  </article>;
}
