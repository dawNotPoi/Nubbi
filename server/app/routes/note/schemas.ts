import type {
  CreateNoteBody,
  UpdateNoteContentBody,
  UpdateNotePropertiesBody,
  UpdateNoteSeriesBody,
} from "@shared/contracts/note";
import { z } from "zod/v3";
import { paginationQuerySchema } from "@/common/pagination";

const booleanQuerySchema = z.enum(["true", "false"]).transform((value) => value === "true");

/** 账号笔记通用筛选；显式解析布尔值，避免把字符串 false 当作 true。 */
export const noteListQuerySchema = paginationQuerySchema.extend({
  published: booleanQuerySchema.optional(),
  hasPassword: booleanQuerySchema.optional(),
  q: z.string().trim().max(100).default(""),
  tag: z.string().trim().max(50).default(""),
  order: z.enum(["newest", "oldest", "updated"]).optional(),
});

/** 已校验的笔记列表筛选。 */
export type NoteListQuery = z.infer<typeof noteListQuerySchema>;

export const noteObjectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid ObjectId");

export const noteStatusSchema = z.enum(["inbox", "active", "archived"]);

export const noteMetaEntrySchema = z.object({
  key: z.string().min(1),
  value: z.unknown(),
  type: z.string().default("text"),
});

// 在 HTTP 边界兼容旧版对象格式，并在 Controller 中统一规范化。
// 新调用方应优先使用数组格式。
export const noteMetaSchema = z.union([
  z.array(noteMetaEntrySchema),
  z.record(z.unknown()),
]);

/** 创建时支持客户端预分配的标识和首版正文，状态由服务端初始化。 */
export const createNoteBodySchema = z.object({
  _id: noteObjectIdSchema.optional(),
  title: z.string().optional(),
  content: z.string().optional(),
  parentId: noteObjectIdSchema.nullable().optional(),
  source: z.enum(["user", "agent"]).optional(),
  author: z.string().nullable().optional(),
  tags: z.array(z.string()).optional(),
  cover: z.string().optional(),
  password: z.string().nullable().optional(),
  date: z.coerce.date().optional(),
  expiresAt: z.coerce.date().nullable().optional(),
  meta: noteMetaSchema.optional(),
}) satisfies z.ZodType<CreateNoteBody<Date>, z.ZodTypeDef, unknown>;

/** 正文接口校验结果应符合客户端提交的写入结构。 */
export const updateNoteContentBodySchema = z.object({
  noteId: noteObjectIdSchema,
  content: z.string(),
  baseContentRevision: z.number().int().nonnegative().optional(),
  clientMutationId: z.string().optional(),
}) satisfies z.ZodType<UpdateNoteContentBody>;

/** 属性更新允许显式清空父级和到期时间，正文另行保存。 */
export const updateNotePropertiesBodySchema = z.object({
  noteId: noteObjectIdSchema,
  title: z.string().optional(),
  author: z.string().nullable().optional(),
  source: z.enum(["user", "agent"]).optional(),
  status: noteStatusSchema.optional(),
  // 旧客户端若夹带公开状态，应明确拒绝整次写入，避免误报撤回成功。
  published: z.never().optional(),
  tags: z.array(z.string()).optional(),
  parentId: noteObjectIdSchema.nullable().optional(),
  meta: noteMetaSchema.optional(),
  cover: z.string().optional(),
  password: z.string().nullable().optional(),
  date: z.coerce.date().optional(),
  expiresAt: z.coerce.date().nullable().optional(),
}) satisfies z.ZodType<UpdateNotePropertiesBody<Date>, z.ZodTypeDef, unknown>;

/** 系列名称与顺序必须一起写入，避免产生没有位置的成员。 */
export const updateNoteSeriesBodySchema = z.object({
  noteId: noteObjectIdSchema,
  series: z.object({
    name: z.string().trim().min(1).max(80).regex(/^[^\r\n]+$/),
    order: z.number().int().min(1).max(9999),
  }).strict().nullable(),
}).strict() satisfies z.ZodType<UpdateNoteSeriesBody>;

export const publishNoteBodySchema = z.object({
  noteId: noteObjectIdSchema,
  published: z.boolean(),
});

export const noteIdBodySchema = z.object({
  noteId: noteObjectIdSchema,
});

export const noteIdQuerySchema = z.object({
  noteId: noteObjectIdSchema,
});

export const noteParentQuerySchema = noteListQuerySchema.extend({
  parentId: noteObjectIdSchema,
});

export const searchNotesBodySchema = paginationQuerySchema.extend({
  title: z.string().trim().min(1).max(100),
});
