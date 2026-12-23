import type { CreateApiKeyInput } from "@shared/contracts/apiKey";
import { validateEmailAddress } from "@/lib/emailAddress";
import { noteObjectIdSchema } from "@/routes/note/schemas";
import { z } from "zod/v3";

const emailSchema = z
  .string({ required_error: "邮箱不能为空" })
  .trim()
  .min(1, "邮箱不能为空")
  .transform((value) => value.toLowerCase())
  .superRefine((value, context) => {
    const message = validateEmailAddress(value);
    if (message) {
      context.addIssue({ code: z.ZodIssueCode.custom, message });
    }
  });

const verificationCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "请输入 6 位数字验证码");

export const emailBodySchema = z.object({
  email: emailSchema,
}).strict();

export const registerEmailBodySchema = z.object({
  email: emailSchema,
  password: z.string().min(8, "密码至少 8 位"),
  code: verificationCodeSchema,
}).strict();

export const verificationCodeBodySchema = z.object({
  email: emailSchema,
  code: verificationCodeSchema,
}).strict();

export const accountDeletionBodySchema = z.object({
  code: verificationCodeSchema,
  confirmed: z
    .boolean({ required_error: "请先确认注销账号操作" })
    .refine(Boolean, "请先确认注销账号操作"),
}).strict();

export const passwordResetBodySchema = z.object({
  email: emailSchema,
  code: verificationCodeSchema,
  newPassword: z.string().min(8, "新密码至少需要 8 位"),
}).strict();

/** 仅允许指定名称和有效期，密钥归属与权限由服务端确定。 */
export const scopedApiKeyBodySchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    expiresIn: z
      .number()
      .int()
      .min(60 * 60 * 24)
      .max(60 * 60 * 24 * 365)
      .optional(),
  })
  .strict() satisfies z.ZodType<CreateApiKeyInput>;

/** 公开笔记密钥必须指定授权根，不能直接提交元数据、账号或权限。 */
export const publishedNotesKeyBodySchema = scopedApiKeyBodySchema.extend({
  rootNoteId: noteObjectIdSchema.toLowerCase(),
});

export const avatarBodySchema = z.object({
  imageUrl: z
    .string()
    .trim()
    .regex(/^(https?:\/\/|data:image\/)/, "请提供有效的图片地址"),
}).strict();
