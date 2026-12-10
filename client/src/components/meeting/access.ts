import type { MeetingAccessResult, MeetingType } from "@/api/meeting";

/** @param meeting 会议排期与结束状态。@param now 当前毫秒时间。@returns 会议是否已结束。 */
export const isMeetingEnded = (meeting: MeetingType, now = Date.now()): boolean =>
  Boolean(meeting.endedAt) ||
  now >=
    new Date(meeting.startTime ?? meeting.createdAt).getTime() + meeting.duration * 60 * 1000;

/** @param reason 服务端拒绝原因。@returns 对应的入会提示。 */
export const getAccessErrorMessage = (
  reason: MeetingAccessResult["reason"],
): string => {
  if (reason === "INVALID_PASSWORD") return "会议密码错误";
  if (reason === "INVALID_INVITATION") return "邀请链接无效，请输入会议密码或向邀请人索取新链接";
  if (reason === "MEETING_ENDED") return "会议已结束";
  if (reason === "NOT_FOUND") return "会议房间不存在";
  return "验证会议权限失败";
};

// 列表与房间间只交接服务器签发的凭证，不写入历史记录或浏览器存储。
let pendingEntry: { meetingId: string; sessionId: string; token: string } | undefined;

/** @param meetingId 目标会议。@param sessionId 当前会话。@param token 刚签发的凭证。@returns 无返回值。 */
export function prepareRoomEntry(meetingId: string, sessionId: string, token: string): void {
  pendingEntry = { meetingId, sessionId, token };
}

/** @param meetingId 当前会议。@param sessionId 当前会话。@returns 可消费一次的匹配凭证。 */
export function takeRoomEntry(meetingId: string, sessionId: string): string | undefined {
  const entry = pendingEntry;
  pendingEntry = undefined;
  return entry?.meetingId === meetingId && entry.sessionId === sessionId ? entry.token : undefined;
}
