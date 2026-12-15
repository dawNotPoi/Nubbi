import { z } from "zod/v3";

const meetingIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/)
  .transform((value) => value.toLowerCase());

export const roomMediaSchema = z
  .object({
    isVideoEnabled: z.boolean().optional(),
    isAudioEnabled: z.boolean().optional(),
    isScreenSharing: z.boolean().optional(),
  })
  .strict();

/** 页面和本次入会的联合标识，认证账号与连接身份从服务端取得。 */
export const leaveMeetingSchema = z
  .object({
    roomId: meetingIdSchema,
    clientSessionId: z.string().uuid(),
    attemptId: z.number().int().safe().positive(),
  })
  .strict();

/** 入会初始媒体快照对应版本 0，后续变更从 1 开始。 */
export const joinMeetingSchema = leaveMeetingSchema.extend({
  accessToken: z.string().min(1).max(4096),
  media: roomMediaSchema.optional(),
});

/** 每次发送全量媒体开关，允许跳过中间版本。 */
export const syncMeetingUserSchema = leaveMeetingSchema.extend({
  mediaRevision: z.number().int().safe().positive(),
  media: roomMediaSchema.required({ isVideoEnabled: true, isAudioEnabled: true }),
});

export const signalSchema = z
  .object({
    targetId: z.string().min(1).max(200),
    connectionId: z.string().uuid(),
    signal: z.union([
      z.object({ type: z.enum(["offer", "answer"]), sdp: z.string().max(100_000) }).strict(),
      z.object({ type: z.literal("candidate"), candidate: z.object({ candidate: z.string().max(4096), sdpMLineIndex: z.number().int().nullable(), sdpMid: z.string().nullable() }) }).strict(),
      z.object({ type: z.literal("renegotiate"), renegotiate: z.literal(true) }).strict(),
      z.object({ type: z.literal("transceiverRequest"), transceiverRequest: z.object({ kind: z.enum(["audio", "video"]), init: z.object({ direction: z.enum(["sendrecv", "sendonly", "recvonly", "inactive"]).optional() }).optional() }) }).strict(),
    ]),
  })
  .strict();

export const roomIdPayloadSchema = z
  .object({ roomId: meetingIdSchema })
  .strict();

export const meetingCommentSchema = z
  .object({
    roomId: meetingIdSchema,
    content: z.string().trim().min(1).max(2000),
  })
  .strict();

/** 入会时可省略的初始设备状态。 */
export type RoomMedia = z.infer<typeof roomMediaSchema>;

/** 通过完整开关校验的会中媒体快照。 */
export type SyncedRoomMedia = z.infer<typeof syncMeetingUserSchema>["media"];
