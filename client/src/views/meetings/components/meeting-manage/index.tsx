import { useEffect, useRef, useState, type ReactElement } from "react";
import { Info, Link2, MessageSquareText, Trash2 } from "lucide-react";
import type { MeetingType } from "@/api/meeting";
import { isMeetingEnded } from "@/components/meeting/access";
import { MeetingInvitationButton } from "@/components/meeting/invitation";
import { Button } from "@/components/ui/button";
import { confirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/dialog";
import { useMeetingManage } from "../../hooks/use-meeting-manage";
import { meetingStart, type AgendaStatus, type MeetingActionHandler } from "../../model/meeting-manage";
import { MeetingCommentsModal } from "./meeting-comments-modal";
import { MeetingEntry } from "./meeting-entry";
import { MeetingManageContent } from "./meeting-manage-content";

type Surface = { type: "detail" | "invite" | "join"; meeting: MeetingType };
type Props = { date: string | null; onDate: (date: string | null) => void; status: AgendaStatus; onStatus: (status: AgendaStatus) => void };

/** @param props 日期、状态和筛选变化回调。@returns 真实会议议程及当前操作需要的对话框。 */
export default function MeetingManage(props: Props): ReactElement {
  const manage = useMeetingManage();
  const [surface, setSurface] = useState<Surface | null>(null);
  const confirmation = useRef<ReturnType<typeof confirmDialog> | null>(null);
  useEffect(() => () => confirmation.current?.destroy(), [manage.currentUserId]);
  const act: MeetingActionHandler = (action, meeting) => {
    if (action === "delete") {
      confirmation.current?.destroy();
      confirmation.current = confirmDialog({ title: "删除会议？", content: "「" + meeting.title + "」及其评论记录将被删除。",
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
  const ended = selected && isMeetingEnded(selected);
  return <><MeetingManageContent {...props} meetings={manage.meetings} loading={manage.loading} failed={manage.failed}
    currentUserId={manage.currentUserId} refresh={manage.refresh} onAction={act} />
    {selected && surface.type === "detail" && <Modal open onCancel={() => setSurface(null)}
      title={selected.title} className="home-workspace md:max-w-[420px] [&_h2]:break-words">
      <p className="mb-3 text-sm text-text-muted">{meetingStart(selected).format("YYYY年M月D日 HH:mm")} · {selected.duration} 分钟</p>
      {!ended && <button type="button" className="meeting-sheet-action" onClick={() => act("invite", selected)}><Link2 />邀请参会</button>}
      {host && <button type="button" className="meeting-sheet-action" onClick={() => act("comments", selected)}><MessageSquareText />评论记录</button>}
      {host && <button type="button" className="meeting-sheet-action text-[var(--danger-text)]" onClick={() => act("delete", selected)}><Trash2 />删除会议</button>}
      {ended && !host && <p className="flex items-center gap-2 text-sm text-text-muted"><Info size={16} />会议已结束</p>}
      {!ended && <div className="meeting-form-actions"><Button variant="primary" onClick={() => act("join", selected)}>进入会议</Button></div>}
    </Modal>}
    {selected && surface.type === "join" && <MeetingEntry key={selected._id} meeting={selected} onClose={() => setSurface(null)} onEnter={manage.join} />}
    {selected && surface.type === "invite" && <MeetingInvitationButton initiallyOpen hideTrigger id={selected._id} title={selected.title}
      startTime={selected.startTime} onClose={() => setSurface(null)} />}
    <MeetingCommentsModal open={manage.commentModalOpen} title={manage.commentMeetingTitle} comments={manage.comments} loading={manage.commentLoading} onClose={manage.closeComments} />
  </>;
}
