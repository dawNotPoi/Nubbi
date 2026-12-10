import { createHmac, timingSafeEqual } from "node:crypto";
import env from "@/lib/env";

/**
 * 生成限定会议与结束时刻的分享码，和个人 Socket 凭证分开使用。
 * @param meetingId 规范化会议 ID。
 * @param expiresAt 会议结束时间戳。
 * @returns 可以放进邀请链接的签名。
 */
export function signMeetingInvitation(meetingId: string, expiresAt: number): string {
  return createHmac("sha256", env.BETTER_AUTH_SECRET)
    .update(`nubbi:meeting-invite:v1:${meetingId}:${expiresAt}`)
    .digest("base64url");
}

/**
 * 按服务端当前排期验证分享码；调用方另行检查会议是否提前结束。
 * @param code 链接携带的分享码。
 * @param meetingId 收件人请求加入的会议。
 * @param expiresAt 会议结束时间戳。
 * @returns 分享码是否与本场有效排期匹配。
 */
export function verifyMeetingInvitation(code: string, meetingId: string, expiresAt: number): boolean {
  if (expiresAt <= Date.now() || !/^[\w-]{43}$/.test(code)) return false;
  return timingSafeEqual(Buffer.from(code), Buffer.from(signMeetingInvitation(meetingId, expiresAt)));
}
