import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { Modal } from "@/components/ui/dialog";
import { authClient } from "@/lib/auth/auth-client";
import { createMeetingAtom } from "@/store/atom/meetingAtom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import "./meeting-form.css";
import "./meeting-dialog.css";
import { toast as message } from "@/components/ui/toast";
import dayjs from "dayjs";
import { useAtomValue } from "jotai";
import { useId, useRef, useState, type ReactElement } from "react";
import type { MeetingType } from "@/api/meeting";
import { MeetingInvitationButton } from "./invitation";

type CreateMeetingModalProps = {
  open: boolean;
  onClose: () => void;
  initialDate?: string | null;
  onCreated?: (meeting: MeetingType) => void;
};

type MeetingFormData = {
  title: string;
  date: string;
  time: string;
  duration: number;
  password: string;
};

// 打开弹窗时默认填入当前时刻，用户可能停留片刻再提交，因此给过去时间留出少量宽限。
const START_TIME_GRACE_MINUTES = 5;

/** 根据打开表单时的本地时刻和列表选中的有效日期预填排期。 */
function initialMeetingForm(title: string, initialDate?: string | null): MeetingFormData {
  const now = dayjs();
  const today = now.format("YYYY-MM-DD");
  return { title, date: initialDate && initialDate >= today ? initialDate : today, time: now.format("HH:mm"), duration: 30, password: "" };
}

/**
 * 渲染可复用的创建会议弹窗，并在打开时重置默认表单值。
 * @param props 打开状态、所选日期与创建完成、关闭回调。
 * @returns 创建会议弹窗。
 */
export const CreateMeetingModal = ({
  open,
  onClose,
  initialDate,
  onCreated,
}: CreateMeetingModalProps): ReactElement => {
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const defaultTitle = `${user?.name || "我"}的会议`;
  const createMeetingMutation = useAtomValue(createMeetingAtom);
  const [createdMeeting, setCreatedMeeting] = useState<MeetingType | null>(null);
  const [creating, setCreating] = useState(false);
  const submittingRef = useRef(false);
  const [formData, setFormData] = useState(() => initialMeetingForm(defaultTitle, initialDate));

  const formOwner = open ? defaultTitle : null;
  const [previousOwner, setPreviousOwner] = useState(formOwner);
  if (previousOwner !== formOwner) {
    setPreviousOwner(formOwner);
    if (open) {
      setCreatedMeeting(null);
      setFormData(initialMeetingForm(defaultTitle, initialDate));
    }
  }

  /**
   * 提交会议并根据服务端结果反馈，同时由 mutation 刷新会议列表缓存。
   * @returns 无返回值。
   */
  const handleCreate = async (): Promise<void> => {
    if (submittingRef.current) return;
    if (!formData.title.trim()) { message.warning("请输入会议标题"); return; }
    const localStart = formData.date + "T" + formData.time;
    const startTime = dayjs(localStart);
    if (!formData.time || !startTime.isValid() || startTime.format("YYYY-MM-DDTHH:mm") !== localStart) { message.warning("请选择有效的开始时间"); return; }
    // 提交时重新计算下限，避免弹窗停留后提交过期排期。
    if (startTime.isBefore(dayjs().subtract(START_TIME_GRACE_MINUTES, "minute"))) { message.warning("开始时间不能早于当前时间"); return; }
    const authSession = requireSession();
    submittingRef.current = true; setCreating(true);
    try {
      const response = await createMeetingMutation.mutateAsync({ title: formData.title.trim(), password: formData.password, duration: formData.duration, startTime: startTime.valueOf() });
      if (!isCurrentSession(authSession)) return;
      if (response.code !== 1) { message.error(response.message || "创建会议失败"); return; }
      setCreatedMeeting(response.data); onCreated?.(response.data); message.success("创建会议成功，可以邀请参会了"); onClose();
    } catch {
      if (!isCurrentSession(authSession)) return;
      message.error("创建结果未确认，表单已保留。请先检查会议列表，避免重复创建。");
    } finally {
      if (isCurrentSession(authSession)) {
        submittingRef.current = false;
        setCreating(false);
      }
    }
  };

  const minimum = dayjs().subtract(START_TIME_GRACE_MINUTES, "minute");
  const minDate = minimum.format("YYYY-MM-DD");
  const titleRef = useRef<HTMLInputElement>(null);
  const formId = useId();

  return <><Modal className="home-workspace meeting-dialog" fixedHeader bodyClassName="meeting-dialog-body" title="创建会议" open={open}
    onCancel={onClose} confirmLoading={creating} maskClosable={!creating} showClose={!creating} initialFocus={titleRef}
    footer={<div className="meeting-dialog-actions"><Button variant="outline" disabled={creating} onClick={onClose}>取消</Button>
      <Button variant="primary" type="submit" form={formId} loading={creating}>创建会议</Button></div>}>
    <form id={formId} className="meeting-form" onSubmit={event => { event.preventDefault(); void handleCreate(); }}>
      <fieldset disabled={creating} className="meeting-form-fields">
        <label className="meeting-field">会议名称
          <Input ref={titleRef} required maxLength={200} placeholder="输入会议名称" value={formData.title}
            onChange={event => setFormData({ ...formData, title: event.target.value })} />
        </label>
        <div className="meeting-schedule-fields">
          <div className="meeting-field"><label htmlFor="meeting-date">会议日期</label>
            <DatePicker id="meeting-date" label="会议日期" value={formData.date} minDate={minDate} disabled={creating}
              onChange={date => { if (date) setFormData({ ...formData, date }); }} />
          </div>
          <div className="meeting-field"><label htmlFor="meeting-start-time">开始时间</label>
            <TimePicker id="meeting-start-time" label="选择开始时间" value={formData.time} disabled={creating}
              min={formData.date === minDate ? minimum.format("HH:mm") : undefined}
              onChange={time => setFormData({ ...formData, time })} />
          </div>
        </div>
        <fieldset className="meeting-duration"><legend>时长（分钟）</legend>
          <div className="duration-options">{[30, 45, 60, 120].map(duration => <label className="duration-option" key={duration}>
            <input type="radio" name="duration" value={duration} checked={formData.duration === duration}
              onChange={() => setFormData({ ...formData, duration })} /><span>{duration}</span>
          </label>)}</div>
        </fieldset>
        <div className="meeting-field"><label htmlFor="meeting-password">入会密码 <small>选填</small></label>
          <PasswordInput id="meeting-password" autoComplete="new-password" maxLength={200} value={formData.password}
            onChange={event => setFormData({ ...formData, password: event.target.value })} />
        </div>
      </fieldset>
    </form>
  </Modal>
    {createdMeeting && <MeetingInvitationButton key={createdMeeting._id} initiallyOpen hideTrigger id={createdMeeting._id} title={createdMeeting.title} startTime={createdMeeting.startTime} hasPassword={createdMeeting.hasPassword} />}
  </>;
};
