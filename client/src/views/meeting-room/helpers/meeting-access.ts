import type { MeetingType } from "@/api/meeting";

/** @param meeting 公开会议信息。@returns 房间守卫是否需要等待密码验证。 */
export const meetingRequiresPassword = (meeting: MeetingType): boolean => Boolean(meeting.hasPassword);
