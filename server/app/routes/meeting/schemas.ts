import { paginationQuerySchema } from "@/common/pagination";
import { z } from "zod/v3";

export const meetingIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid ObjectId")
  .transform((value) => value.toLowerCase());

export const createMeetingBodySchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    startTime: z.coerce.date(),
    duration: z.coerce.number().int().min(1).max(24 * 60),
    password: z.string().max(200).optional(),
  })
  .strict();

export const meetingIdQuerySchema = z
  .object({ id: meetingIdSchema })
  .strict();

export const deleteMeetingQuerySchema = z
  .object({ _id: meetingIdSchema })
  .strict();

export const validateMeetingAccessBodySchema = z
  .object({
    id: meetingIdSchema,
    password: z.string().default(""),
    inviteCode: z.string().max(128).optional(),
  })
  .strict();

/** 邀请人可使用本人入会凭证或手动验密生成本场分享码。 */
export const meetingInvitationBodySchema = z.object({
  id: meetingIdSchema,
  password: z.string().max(200).optional(),
  accessToken: z.string().max(4096).optional(),
}).strict();

export const legacyMeetingPageSchema = z
  .object({
    page: z.coerce.number().int().safe().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(10),
    _id: meetingIdSchema.optional(),
    hostId: z.string().trim().min(1).max(200).optional(),
    title: z.string().trim().min(1).max(200).optional(),
  })
  .strict()
  .refine(
    ({ page, pageSize }) =>
      (page - 1) * pageSize <= Number.MAX_SAFE_INTEGER,
    "Pagination offset is too large",
  );

export type CreateMeetingBody = z.infer<typeof createMeetingBodySchema>;

/** 主持人读取评论的分页查询。 */
export const meetingCommentsQuerySchema = paginationQuerySchema.extend({ id: meetingIdSchema }).strict();

/** 关闭网页时通过 HTTP keepalive 兜底离会的请求体。 */
export const leaveMeetingBodySchema = z
  .object({
    roomId: meetingIdSchema,
    peerId: z.string().min(1).max(200),
    clientSessionId: z.string().uuid(),
    attemptId: z.number().int().safe().positive(),
  })
  .strict();
