import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { authClient } from "@/lib/auth/auth-client";
import { createMeetingAtom } from "@/store/atom/meetingAtom";
import { toast as message } from "@/components/ui/toast";
import dayjs from "dayjs";
import { useAtomValue } from "jotai";
import { useRef, useState } from "react";
import { ApiRequestError } from "@/api/request";
import type { Meeting } from "@/api/meeting";

/** 弹窗可见时初始化排期，成功后通知列表并关闭弹窗。 */
export type CreateMeetingModalProps = {
  open: boolean;
  onClose: () => void;
  initialDate?: string | null;
  onCreated?: (meeting: Meeting) => void;
};

type MeetingFormData = {
  title: string;
  date: string;
  time: string;
  duration: number;
  password: string;
};

interface MeetingFormState {
  formData: MeetingFormData;
  setFormData: (values: MeetingFormData) => void;
  createdMeeting: Meeting | null;
  creating: boolean;
  handleCreate: () => Promise<void>;
  minDate: string;
  minTime?: string;
}

// 打开弹窗时默认填入当前时刻，用户可能停留片刻再提交，因此给过去时间留出少量宽限。
const START_TIME_GRACE_MINUTES = 5;

/** 根据打开表单时的本地时刻和列表选中的有效日期预填排期。 */
function initialMeetingForm(title: string, initialDate?: string | null): MeetingFormData {
  const now = dayjs();
  const today = now.format("YYYY-MM-DD");
  return {
    title,
    date: initialDate && initialDate >= today ? initialDate : today,
    time: now.format("HH:mm"),
    duration: 30,
    password: "",
  };
}

/**
 * 开启新一轮表单时重新预填日期和标题，提交后只处理发起账号的响应。
 * @param options 开关、初始日期与创建完成、关闭回调。
 * @returns 表单、时间下限、提交状态和已创建的会议。
 */
export function useCreateMeetingForm({
  open,
  initialDate,
  onCreated,
  onClose,
}: CreateMeetingModalProps): MeetingFormState {
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const defaultTitle = `${user?.name || "我"}的会议`;
  const createMeetingMutation = useAtomValue(createMeetingAtom);
  const [createdMeeting, setCreatedMeeting] = useState<Meeting | null>(null);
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
    if (!formData.title.trim()) {
      message.warning("请输入会议标题");
      return;
    }
    const localStart = formData.date + "T" + formData.time;
    const startTime = dayjs(localStart);
    if (
      !formData.time ||
      !startTime.isValid() ||
      startTime.format("YYYY-MM-DDTHH:mm") !== localStart
    ) {
      message.warning("请选择有效的开始时间");
      return;
    }
    // 提交时重新计算下限，避免弹窗停留后提交过期排期。
    if (startTime.isBefore(dayjs().subtract(START_TIME_GRACE_MINUTES, "minute"))) {
      message.warning("开始时间不能早于当前时间");
      return;
    }
    const authSession = requireSession();
    submittingRef.current = true;
    setCreating(true);
    try {
      const meeting = await createMeetingMutation.mutateAsync({
        title: formData.title.trim(),
        password: formData.password,
        duration: formData.duration,
        startTime: startTime.valueOf(),
      });
      if (!isCurrentSession(authSession)) return;
      setCreatedMeeting(meeting);
      onCreated?.(meeting);
      message.success("创建会议成功，可以邀请参会了");
      onClose();
    } catch (error) {
      if (!isCurrentSession(authSession)) return;
      message.error(
        error instanceof ApiRequestError && error.status < 500
          ? error.message
          : "创建结果未确认，表单已保留。请先检查会议列表，避免重复创建。",
      );
    } finally {
      if (isCurrentSession(authSession)) {
        submittingRef.current = false;
        setCreating(false);
      }
    }
  };

  const minimum = dayjs().subtract(START_TIME_GRACE_MINUTES, "minute");
  const minDate = minimum.format("YYYY-MM-DD");
  return {
    formData,
    setFormData,
    createdMeeting,
    creating,
    handleCreate,
    minDate,
    minTime: formData.date === minDate ? minimum.format("HH:mm") : undefined,
  };
}
