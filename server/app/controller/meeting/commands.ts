import { httpError } from "@/common/http-error";
import type { AuthenticatedUser } from "@/lib/authUser";
import meeting from "@/models/meeting";
import meetingComment from "@/models/meetingComment";
import {
  reserveMeetingAccessAttempt,
  settleMeetingAccessAttempt,
} from "@/services/meeting/access-rate-limit";
import {
  autoEndExpiredMeeting,
  getMeetingEndTimestamp,
} from "@/services/meeting/lifecycle";
import {
  serializeMeetingListItem,
  type MeetingListItem,
} from "@/services/meeting/list-dto";
import {
  hashMeetingPassword,
  verifyLegacyMeetingPassword,
  verifyMeetingPassword,
} from "@/services/meeting/password";
import {
  beginMeetingClosures,
  cancelMeetingClosures,
} from "@/services/meeting/mutation-guard";
import {
  type MeetingMemberIdentity,
  notifyMeetingMemberLeave,
  notifyMeetingRoomClosure,
} from "@/services/meeting/room-events";
import { signMeetingInvitation, verifyMeetingInvitation } from "@/services/meeting/invitation";
import { issueMeetingAccessToken, verifyMeetingAccessToken } from "./access-token";
import type { MeetingAccessResult } from "./types";

/** 创建会议输入参数 */
type CreateMeetingInput = {
  title: string;
  startTime: Date;
  duration: number;
  password?: string;
};

/** 校验会议访问输入参数 */
type ValidateMeetingAccessInput = {
  id: string;
  password: string;
  inviteCode?: string;
};

export async function createMeeting(
  actor: AuthenticatedUser,
  input: CreateMeetingInput,
): Promise<MeetingListItem> {
  const normalizedPassword = input.password?.trim() || "";
  const created = await meeting.create({
    ...input,
    hostId: actor.id,
    password: "",
    passwordHash: await hashMeetingPassword(normalizedPassword),
  });
  return serializeMeetingListItem(created);
}

/** 删除自己主持的会议：触发房间关闭通知并清理评论 */
export async function deleteHostedMeeting(
  actor: AuthenticatedUser,
  meetingId: string,
): Promise<MeetingListItem> {
  const owned = await meeting.exists({ _id: meetingId, hostId: actor.id });
  if (!owned) throw httpError(404, "Meeting not found");

  await beginMeetingClosures([meetingId]);
  try {
    const deleted = await meeting.findOneAndDelete({
      _id: meetingId,
      hostId: actor.id,
    });
    if (!deleted) throw httpError(404, "Meeting not found");

    await notifyMeetingRoomClosure({
      roomId: meetingId,
      endedBy: actor.id,
      reason: "deleted",
    });
    await meetingComment.deleteMany({ roomId: meetingId });
    return serializeMeetingListItem(deleted);
  } finally {
    cancelMeetingClosures([meetingId]);
  }
}

/** 邀请人与收件人手动验密共用限流和旧密码迁移。 */
async function checkMeetingPassword(
  item: { _id: unknown; password?: string | null; passwordHash?: string | null },
  userId: string,
  password: string,
): Promise<boolean> {
  const meetingId = String(item._id);
  const limit = reserveMeetingAccessAttempt(meetingId, userId);
  if (!limit.allowed) {
    throw httpError(429, "会议密码尝试过于频繁，请稍后再试", {
      retryAfterSeconds: limit.retryAfterSeconds,
    });
  }
  let matched = false;
  try {
    matched = item.passwordHash
      ? await verifyMeetingPassword(password, item.passwordHash)
      : verifyLegacyMeetingPassword(password, item.password ?? "");
  } finally {
    settleMeetingAccessAttempt(meetingId, userId, matched);
  }
  if (matched && !item.passwordHash && item.password) {
    await meeting.updateOne({ _id: meetingId, password: item.password }, {
      $set: { password: "", passwordHash: await hashMeetingPassword(item.password) },
    });
  }
  return matched;
}

/**
 * 已有入会权限的邀请人可为本场分享免输密码链接。
 * @param actor 当前登录的邀请人。
 * @param input 目标会议及邀请人可提供的本人凭证或密码。
 * @returns 普通邀请、待验证状态或签名分享码。
 */
export async function prepareMeetingInvitation(
  actor: AuthenticatedUser,
  input: { id: string; accessToken?: string; password?: string },
): Promise<{ kind: "plain" | "password_required" } | { kind: "verified"; inviteCode: string }> {
  const item = await autoEndExpiredMeeting(await meeting.findById(input.id));
  if (!item) throw httpError(404, "会议不存在");
  const expiresAt = getMeetingEndTimestamp(item);
  if (item.endedAt || !expiresAt) throw httpError(410, "会议已结束");
  if (!item.passwordHash && !item.password) return { kind: "plain" };
  const meetingId = String(item._id);
  if (item.hostId !== actor.id) {
    const claims = input.accessToken && await verifyMeetingAccessToken(input.accessToken);
    if (!claims || claims.meetingId !== meetingId || claims.userId !== actor.id) {
      if (!input.password) return { kind: "password_required" };
      if (!await checkMeetingPassword(item, actor.id, input.password)) throw httpError(403, "会议密码错误");
    }
  }
  return { kind: "verified", inviteCode: signMeetingInvitation(meetingId, expiresAt) };
}

/**
 * 验证会议状态与邀请或密码，并签发收件人自己的访问凭证。
 * @param actor 当前登录用户。
 * @param input 会议 ID、密码或分享码。
 * @returns 访问凭证或未通过原因。
 */
export async function validateMeetingAccess(
  actor: AuthenticatedUser,
  input: ValidateMeetingAccessInput,
): Promise<MeetingAccessResult> {
  const item = await autoEndExpiredMeeting(await meeting.findById(input.id));
  if (!item) return { passed: false, reason: "NOT_FOUND" };
  if (item.endedAt) return { passed: false, reason: "MEETING_ENDED" };
  const meetingExpiresAt = getMeetingEndTimestamp(item);
  if (meetingExpiresAt === null || !Number.isFinite(meetingExpiresAt)) {
    return { passed: false, reason: "MEETING_ENDED" };
  }

  if (item.passwordHash || item.password) {
    if (input.inviteCode !== undefined) {
      if (!verifyMeetingInvitation(input.inviteCode, String(item._id), meetingExpiresAt)) {
        return { passed: false, reason: "INVALID_INVITATION" };
      }
    } else if (!await checkMeetingPassword(item, actor.id, input.password)) {
      return { passed: false, reason: "INVALID_PASSWORD" };
    }
  }

  const grant = await issueMeetingAccessToken({
    meetingId: String(item._id),
    userId: actor.id,
    expiresAt: meetingExpiresAt,
  });
  return { passed: true, reason: "OK", ...grant };
}

/**
 * 供关闭网页时的 HTTP keepalive 兜底调用，按登录用户与会话标识立即移出房间成员。
 * @param actor 已鉴权的当前用户。
 * @param input 目标房间及待清理的客户端连接标识。
 * @returns 确认已受理离会清理的结果。
 */
export function leaveMeetingByHttp(
  actor: AuthenticatedUser,
  input: Omit<MeetingMemberIdentity, "userId">,
): { ok: true } {
  notifyMeetingMemberLeave({
    roomId: input.roomId,
    userId: actor.id,
    peerId: input.peerId,
    clientSessionId: input.clientSessionId,
    attemptId: input.attemptId,
  });
  return { ok: true };
}
