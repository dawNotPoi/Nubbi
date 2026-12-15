import env from "@/lib/env";
import { jwtVerify, SignJWT } from "jose";

/** 会议访问令牌的签发者与受众标识。 */
const TOKEN_ISSUER = "nubbi-meeting";
const TOKEN_AUDIENCE = "nubbi-meeting-socket";
/** 保障会议超过预定时间继续进行时重连与新入会不因令牌过早过期被拒。 */
const MEETING_ACCESS_TOKEN_MIN_TTL_MS = 6 * 60 * 60 * 1000;
const tokenSecret = new TextEncoder().encode(env.BETTER_AUTH_SECRET);

/** 会议访问授权结果。 */
export type MeetingAccessGrant = {
  accessToken: string;
  expiresInSeconds: number;
};

/** 会议访问令牌的载荷声明。 */
export type MeetingAccessClaims = {
  meetingId: string;
  userId: string;
};

type MeetingAccessTokenInput = MeetingAccessClaims & {
  expiresAt: number;
};

/**
 * 签发会议访问令牌（HS256 JWT）；有效期不低于 6 小时以支持拖堂，每次入会仍实时查库校验会议状态。
 * @param input 会议 ID、用户 ID 与预定结束时间戳。
 * @returns 签发的令牌及剩余秒数。
 */
export async function issueMeetingAccessToken(
  input: MeetingAccessTokenInput,
): Promise<MeetingAccessGrant> {
  const nowMs = Date.now();
  const nowSeconds = Math.floor(nowMs / 1_000);
  const targetExpiryMs = Math.max(
    input.expiresAt,
    nowMs + MEETING_ACCESS_TOKEN_MIN_TTL_MS,
  );
  const expirationTime = Math.max(
    nowSeconds + 1,
    Math.ceil(targetExpiryMs / 1_000),
  );
  const expiresInSeconds = expirationTime - nowSeconds;
  const accessToken = await new SignJWT({ meetingId: input.meetingId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(input.userId)
    .setIssuer(TOKEN_ISSUER)
    .setAudience(TOKEN_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(expirationTime)
    .sign(tokenSecret);

  return { accessToken, expiresInSeconds };
}

/** 校验会议访问令牌，失败返回 null */
export async function verifyMeetingAccessToken(
  token: string,
): Promise<MeetingAccessClaims | null> {
  try {
    const { payload } = await jwtVerify(token, tokenSecret, {
      algorithms: ["HS256"],
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    });
    if (typeof payload.sub !== "string") return null;
    if (typeof payload.meetingId !== "string") return null;

    return {
      meetingId: payload.meetingId,
      userId: payload.sub,
    };
  } catch {
    return null;
  }
}
