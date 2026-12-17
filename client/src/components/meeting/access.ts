import type { MeetingAccessResult } from "@shared/contracts/meeting";
import type { Meeting } from "@/api/meeting";

/**
 * @param meeting 会议排期与结束状态。
 * @param now 当前毫秒时间。
 * @returns 会议是否已结束。
 */
export const isMeetingEnded = (meeting: Meeting, now = Date.now()): boolean =>
  Boolean(meeting.endedAt) ||
  now >= new Date(meeting.startTime ?? meeting.createdAt).getTime() + meeting.duration * 60 * 1000;

/**
 * @param reason 服务端拒绝原因。
 * @returns 对应的入会提示。
 */
export const getAccessErrorMessage = (reason: MeetingAccessResult["reason"]): string => {
  if (reason === "INVALID_PASSWORD") return "会议密码错误";
  if (reason === "INVALID_INVITATION") return "邀请链接无效，请输入会议密码或向邀请人索取新链接";
  if (reason === "MEETING_ENDED") return "会议已结束";
  if (reason === "NOT_FOUND") return "会议房间不存在";
  return "验证会议权限失败";
};
