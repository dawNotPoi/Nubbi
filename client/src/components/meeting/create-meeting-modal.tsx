import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { Modal } from "@/components/ui/dialog";
import { authClient } from "@/lib/auth/auth-client";
import { createMeetingAtom } from "@/store/atom/meetingAtom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Select } from "@/components/ui/select";
import { toast as message } from "@/components/ui/toast";
import dayjs from "dayjs";
import { useAtomValue } from "jotai";
import { useRef, useState, type ReactElement } from "react";
import type { MeetingType } from "@/api/meeting";
import { MeetingInvitationButton } from "./invitation";

type CreateMeetingModalProps = {
  open: boolean;
  onClose: () => void;
};

type MeetingFormData = {
  title: string;
  startTime: string;
  duration: number;
  password: string;
};

// 打开弹窗时默认填入当前时刻，用户可能停留片刻再提交，因此给过去时间留出少量宽限。
const START_TIME_GRACE_MINUTES = 5;

/** @param title 默认会议标题。@returns 本次打开时的初始表单。 */
function initialMeetingForm(title: string): MeetingFormData {
  return { title, startTime: dayjs().format("YYYY-MM-DDTHH:mm"), duration: 30, password: "" };
}

/**
 * 渲染可复用的创建会议弹窗，并在打开时重置默认表单值。
 * @param open 弹窗是否打开。
 * @param onClose 关闭弹窗的回调。
 * @returns 创建会议弹窗。
 */
export const CreateMeetingModal = ({
  open,
  onClose,
}: CreateMeetingModalProps): ReactElement => {
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const defaultTitle = `${user?.name || "我"}的会议`;
  const createMeetingMutation = useAtomValue(createMeetingAtom);
  const [createdMeeting, setCreatedMeeting] = useState<MeetingType | null>(null);
  const [creating, setCreating] = useState(false);
  const submittingRef = useRef(false);
  const [formData, setFormData] = useState(() => initialMeetingForm(defaultTitle));

  const formOwner = open ? defaultTitle : null;
  const [previousOwner, setPreviousOwner] = useState(formOwner);
  if (previousOwner !== formOwner) {
    setPreviousOwner(formOwner);
    if (open) {
      setCreatedMeeting(null);
      setFormData(initialMeetingForm(defaultTitle));
    }
  }

  /**
   * 提交会议并根据服务端结果反馈，同时由 mutation 刷新会议列表缓存。
   * @returns 无返回值。
   */
  const handleCreate = async (): Promise<void> => {
    if (submittingRef.current) return;
    if (!formData.title.trim()) { message.warning("请输入会议标题"); return; }
    const startTime = dayjs(formData.startTime);
    if (!formData.startTime || !startTime.isValid()) { message.warning("请选择有效的开始时间"); return; }
    // 保留旧 DatePicker 的 minDate 约束：本地时间输入没有选择器限制，提交前再校验一次。
    if (startTime.isBefore(dayjs().subtract(START_TIME_GRACE_MINUTES, "minute"))) { message.warning("开始时间不能早于当前时间"); return; }
    const authSession = requireSession();
    submittingRef.current = true; setCreating(true);
    try {
      const response = await createMeetingMutation.mutateAsync({ ...formData, startTime: startTime.valueOf(), title: formData.title.trim() });
      if (!isCurrentSession(authSession)) return;
      if (response.code !== 1) { message.error(response.message || "创建会议失败"); return; }
      setCreatedMeeting(response.data); message.success("创建会议成功，可以邀请参会了"); onClose();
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

  // 本地日期时间输入没有日期面板，用 min 挡掉过去时间；宽限与提交校验保持一致。
  const minStartTime = dayjs()
    .subtract(START_TIME_GRACE_MINUTES, "minute")
    .format("YYYY-MM-DDTHH:mm");

  return (
    <><Modal
      className="md:max-w-[440px]"
      onCancel={() => { if (!creating) onClose(); }}
      maskClosable={!creating}
      open={open}
      showClose={!creating}
      title="创建会议"
    >
      <form className="space-y-4 pb-2 pt-4" onSubmit={(event) => { event.preventDefault(); void handleCreate(); }}>
        <fieldset disabled={creating} className="space-y-4">
        <label className="grid gap-2 text-sm text-text-muted" htmlFor="meeting-title">
          会议标题
          <Input
            id="meeting-title"
            onChange={(event) =>
              setFormData((value) => ({ ...value, title: event.target.value }))
            }
            placeholder="请输入会议标题"
            value={formData.title}
          />
        </label>

        <label className="grid gap-2 text-sm text-text-muted" htmlFor="meeting-start-time">
          开始时间
          <Input
            className="w-full"
            type="datetime-local"
            min={minStartTime}
            required
            id="meeting-start-time"
            onChange={(event) => {
              setFormData((current) => ({
                ...current,
                startTime: event.target.value,
              }));
            }}
            value={formData.startTime}
          />
        </label>

        <label className="grid gap-2 text-sm text-text-muted" htmlFor="meeting-duration">
          会议时长
          <Select
            id="meeting-duration"
            onValueChange={(duration) =>
              setFormData((value) => ({ ...value, duration: Number(duration) }))
            }
            options={[
              { label: "30 分钟", value: "30" },
              { label: "45 分钟", value: "45" },
              { label: "1 小时", value: "60" },
              { label: "2 小时", value: "120" },
            ]}
            value={String(formData.duration)}
            disabled={creating}
          />
        </label>

        <label className="grid gap-2 text-sm text-text-muted" htmlFor="meeting-password">
          入会密码（可选）
          <PasswordInput
            id="meeting-password"
            onChange={(event) =>
              setFormData((value) => ({
                ...value,
                password: event.target.value,
              }))
            }
            placeholder="留空表示无需密码"
            value={formData.password}
          />
        </label>
        </fieldset>
        <div className="flex justify-end gap-2"><Button variant="outline" disabled={creating} onClick={onClose}>取消</Button><Button variant="primary" type="submit" loading={creating}>创建会议</Button></div>
      </form>
    </Modal>
    {createdMeeting && <MeetingInvitationButton key={createdMeeting._id} initiallyOpen hideTrigger id={createdMeeting._id} title={createdMeeting.title} startTime={createdMeeting.startTime} />}
    </>
  );
};
