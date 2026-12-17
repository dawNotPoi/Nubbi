import type { MeetingComment } from "@shared/contracts/meeting";

/** 会议模块统一的 Socket.IO 事件名契约，与服务端保持 1:1 对应。 */
export const MEETING_EVENTS = {
  JOIN: "meeting:join",
  LEAVE: "meeting:leave",
  MEDIA_SYNC: "meeting:media-sync",
  MEMBERS: "meeting:members",
  RTC_NEGOTIATE: "meeting:rtc-negotiate",
  RTC_SESSION: "meeting:rtc-session",
  RTC_SIGNAL: "meeting:rtc-signal",
  COMMENT_SEND: "meeting:comment-send",
  COMMENTS: "meeting:comments",
  END: "meeting:end",
  ENDED: "meeting:ended",
  KICKED: "meeting:kicked",
  PING: "meeting:ping",
} as const;

/** 会议结束原因标识。 */
export type MeetingEndedReason = "host_ended" | "deleted" | "expired";

/** 服务端下发的会议结束事件载荷。 */
export type MeetingEndedPayload = {
  roomId: string;
  endedBy: string;
  reason?: MeetingEndedReason;
};

/** 服务端下发的单席位顶替踢出载荷。 */
export type MeetingKickedPayload = {
  roomId: string;
  reason?: "SESSION_REPLACED";
};

/** 服务端统一评论推送载荷（历史快照与实时追加共用同一事件）。 */
export type MeetingCommentsPayload = {
  mode: "snapshot" | "append";
  comments: MeetingComment[];
};
