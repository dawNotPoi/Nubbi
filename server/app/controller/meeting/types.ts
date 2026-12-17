import type { MeetingComment } from "@shared/contracts/meeting";

/** 发送 HTTP 响应或实时事件之前，服务端保留日期对象。 */
export type MeetingCommentInfo = MeetingComment<Date>;

/** 会议室接纳连接失败时的业务原因。 */
export type MeetingJoinFailureReason =
  | "INVALID_ACCESS"
  | "MEETING_NOT_FOUND"
  | "MEETING_ENDED";

/** 连接被接纳时返回过期时间，失败时返回业务原因。 */
export type MeetingJoinResult =
  | { ok: true; expiresAt: number }
  | { ok: false; reason: MeetingJoinFailureReason };
