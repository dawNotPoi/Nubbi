import type { MeetingType } from "@/api/meeting";

/**
 * 判断进入该会议房间前是否需要经过密码校验。
 * @param meeting 公开会议基本信息。
 * @returns 是否需要密码验证。
 */
export const meetingRequiresPassword = (meeting: MeetingType): boolean =>
  Boolean(meeting.hasPassword);
