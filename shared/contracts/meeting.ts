/** 浏览器提交毫秒时间戳，服务端路由将其转换为 Date。 */
export interface CreateMeetingBody<TStartTime = number> {
  title: string;
  startTime: TStartTime;
  duration: number;
  password?: string;
}

/** 验证入会时，未填密码沿用空字符串，分享码仅在通过邀请进入时存在。 */
export interface ValidateMeetingAccessBody {
  id: string;
  password: string;
  inviteCode?: string;
}

/** 邀请人可提供入会凭证，或在弹窗中输入密码。 */
export interface MeetingInvitationBody {
  id: string;
  accessToken?: string;
  password?: string;
}

/** 入会验证被拒绝时，客户端按原因决定是否允许重新输入密码。 */
export type MeetingAccessFailureReason =
  | "NOT_FOUND"
  | "INVALID_PASSWORD"
  | "INVALID_INVITATION"
  | "MEETING_ENDED";

/** 验证通过后才可获取本人入会凭证和有效期。 */
export type MeetingAccessResult =
  | {
      passed: true;
      reason: "OK";
      accessToken: string;
      expiresInSeconds: number;
    }
  | {
      passed: false;
      reason: MeetingAccessFailureReason;
    };

/** 只有服务端验证过的邀请才附带免输密码的邀请代码。 */
export type MeetingInviteResult =
  | { kind: "plain" | "password_required" }
  | { kind: "verified"; inviteCode: string };

/** 历史记录和实时消息共用评论字段。服务端使用 Date，传输后为字符串。 */
export interface MeetingComment<TDate = string> {
  _id: string;
  roomId: string;
  meetingId: string;
  content: string;
  userId: string;
  name: string;
  avatar: string;
  createdAt: TDate;
  updatedAt: TDate;
}
