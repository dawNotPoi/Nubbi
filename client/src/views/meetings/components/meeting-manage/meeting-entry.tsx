import { validateMeetingAccess, type MeetingType } from "@/api/meeting";
import { getAccessErrorMessage, prepareRoomEntry } from "@/components/meeting/access";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { PasswordInput } from "@/components/ui/password-input";
import { isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import { useRef, useState, type ReactElement } from "react";
import { meetingStart, weekday } from "../../model/meeting-manage";

/** @param props 所选会议、关闭动作及进入房间的路由回调。@returns 带真实密码校验的入会摘要。 */
export function MeetingEntry({ meeting, onClose, onEnter }: { meeting: MeetingType; onClose: () => void; onEnter: (id: string) => void }): ReactElement {
  const start = meetingStart(meeting);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const passwordRef = useRef<HTMLInputElement>(null);
  /** 当前页面验证需要密码的会议，房间消费同一服务端凭证。 */
  async function enter(): Promise<void> {
    if (pending.current) return;
    if (!meeting.hasPassword) { onEnter(meeting._id); return; }
    const session = requireSession();
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await validateMeetingAccess(meeting._id, password);
      if (!isCurrentSession(session)) return;
      if (response.code !== 1 || !response.data?.passed || !response.data.accessToken) {
        setError(response.data ? getAccessErrorMessage(response.data.reason) : response.message || "验证失败，请重试");
        return;
      }
      prepareRoomEntry(meeting._id, session.session.id, response.data.accessToken);
      onEnter(meeting._id);
    } catch (cause) {
      if (isCurrentSession(session)) setError(cause instanceof Error ? cause.message : "验证失败，请重试");
    } finally {
      pending.current = false;
      if (isCurrentSession(session)) setBusy(false);
    }
  }
  return <Modal open title="入会准备" onCancel={onClose} confirmLoading={busy} showClose={!busy} maskClosable={!busy}
    initialFocus={meeting.hasPassword ? passwordRef : undefined} className="home-workspace md:max-w-[420px]">
    <form className="meeting-form" onSubmit={event => { event.preventDefault(); void enter(); }}>
      <div className="meeting-entry-summary"><time dateTime={start.format("YYYY-MM-DD")}><small>{start.month()+1}月</small><b>{start.format("DD")}</b></time>
        <div><strong>{meeting.title}</strong><p>{weekday(start)} · {start.format("HH:mm")} – {start.add(meeting.duration, "minute").format("HH:mm")}</p></div></div>
      {meeting.hasPassword && <div className="meeting-field"><label htmlFor="entry-password">入会密码</label>
        <PasswordInput id="entry-password" ref={passwordRef} value={password} required disabled={busy} autoComplete="off"
          aria-invalid={Boolean(error)} aria-describedby={error ? "entry-error" : undefined} onChange={event => { setPassword(event.target.value); setError(""); }} /></div>}
      {error && <p id="entry-error" role="alert" className="text-sm text-[var(--danger-text)]">{error}</p>}
      <div className="meeting-form-actions"><Button variant="outline" disabled={busy} onClick={onClose}>取消</Button><Button variant="primary" type="submit" loading={busy}>进入会议</Button></div>
    </form>
  </Modal>;
}
