import { useEffect, useRef, useState, type ReactElement } from "react";
import { Link2, MessageSquareText, Trash2 } from "lucide-react";
import type { MeetingType } from "@/api/meeting";
import { isMeetingEnded } from "@/components/meeting/access";
import { MeetingInvitationButton } from "@/components/meeting/invitation";
import { Button } from "@/components/ui/button";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useMeetingManage } from "../../hooks/use-meeting-manage";
import { meetingStart, type AgendaStatus, type MeetingActionHandler } from "../../model/meeting-manage";
import { MeetingCommentsModal } from "./meeting-comments-modal";
import { MeetingEntry } from "./meeting-entry";
import { MeetingManageContent } from "./meeting-manage-content";
import { MeetingSummary } from "./meeting-summary";

type Surface = { type: "detail" | "invite" | "join"; meeting: MeetingType };
type Props = { date: string | null; onDate: (date: string | null) => void; status: AgendaStatus; onStatus: (status: AgendaStatus) => void };

/** @param props 日期、状态和筛选变化回调。@returns 真实会议议程及当前操作需要的对话框。 */
export default function MeetingManage(props: Props): ReactElement {
  const manage = useMeetingManage();
  const mobile = useIsMobile();
  const [surface, setSurface] = useState<Surface | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const confirmation = useRef<ReturnType<typeof confirmDialog> | null>(null);
  useEffect(() => () => confirmation.current?.destroy(), [manage.currentUserId]);
  const act: MeetingActionHandler = (action, meeting) => {
    if (action === "delete") {
      confirmation.current?.destroy();
      confirmation.current = confirmDialog({ title: <span className="meeting-delete-title"><Trash2 aria-hidden="true" />删除会议？</span>,
        content: <><strong className="block break-words font-medium text-text-primary">{meeting.title || "未命名会议"}</strong>
          <p className="mt-1">这场会议和其中的评论记录将一并删除。</p></>,
        danger: true, okText: "确认删除", cancelText: "取消", onOk: async () => { await manage.remove(meeting._id); setSurface(null); } });
    } else if (action === "comments") {
      setSurface(null);
      void manage.viewComments(meeting);
    } else {
      setSurface({ type: action, meeting });
    }
  };
  const selected = surface?.meeting;
  const host = selected && selected.hostId === manage.currentUserId;
  const ended = selected && isMeetingEnded(selected, now);
  return <><MeetingManageContent {...props} now={now} meetings={manage.meetings} loading={manage.loading} failed={manage.failed}
    currentUserId={manage.currentUserId} refresh={manage.refresh} onAction={act} />
    {selected && surface.type === "detail" && <Modal open fixedHeader onCancel={() => setSurface(null)}
      title="会议详情" className="home-workspace meeting-dialog" bodyClassName="meeting-dialog-body"
      footer={<div className="meeting-dialog-actions">
        {!ended && <Button variant="ghost" onClick={() => act("invite", selected)}><Link2 aria-hidden="true" />邀请参会</Button>}
        {host && <Button variant="outline" onClick={() => act("comments", selected)}><MessageSquareText aria-hidden="true" />评论记录</Button>}
        {!ended && <Button variant="primary" onClick={() => act("join", selected)}>进入会议</Button>}
        {ended && !host && <Button variant="outline" onClick={() => setSurface(null)}>关闭</Button>}
      </div>}>
      <MeetingSummary meeting={selected} />
      <dl className="meeting-detail-facts">
        <div><dt>会议状态</dt><dd>{ended ? "已结束" : meetingStart(selected).valueOf() <= now ? "进行中" : "待举行"}</dd></div>
        <div><dt>会议时长</dt><dd>{selected.duration} 分钟</dd></div>
        <div><dt>入会密码</dt><dd>{selected.hasPassword ? "需要密码" : "无需密码"}</dd></div>
      </dl>
      {mobile && host && <Button variant="destructive" onClick={() => act("delete", selected)}><Trash2 aria-hidden="true" />删除会议</Button>}
    </Modal>}
    {selected && surface.type === "join" && <MeetingEntry key={selected._id} meeting={selected} onClose={() => setSurface(null)} onEnter={manage.join} />}
    {selected && surface.type === "invite" && <MeetingInvitationButton initiallyOpen hideTrigger id={selected._id} title={selected.title}
      startTime={meetingStart(selected).valueOf()} hasPassword={selected.hasPassword} onClose={() => setSurface(null)} />}
    <MeetingCommentsModal open={manage.commentModalOpen} title={manage.commentMeetingTitle} comments={manage.comments} loading={manage.commentLoading} onClose={manage.closeComments} />
  </>;
}
