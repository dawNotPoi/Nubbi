import { paginationQuerySchema } from "@/common/pagination";
import { noteObjectIdSchema } from "@/routes/note/schemas";
import { z } from "zod/v3";

/** 根只能用于核对绑定；必需标签筛选会同时作用于详情和父标题。 */
export const publicationScopeSchema = z.object({
  rootNoteId: noteObjectIdSchema.toLowerCase().optional(),
  requiredTag: z.string().trim().min(1).max(50).optional(),
});

/** 列表只接受有界的分页和字面搜索。 */
export const publishedNotesQuerySchema = paginationQuerySchema.merge(publicationScopeSchema).extend({
  limit: z.coerce.number().int().min(1).max(50).default(12),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
  q: z.string().trim().max(100).default(""),
  tag: z.string().trim().max(50).default(""),
  order: z.enum(["newest", "oldest", "updated"]).default("newest"),
});

/** 使用笔记的稳定标识。 */
export const publishedNoteParamsSchema = z.object({
  id: noteObjectIdSchema.toLowerCase(),
});

/** 轻量索引可按千条分页，偏移量沿用非负安全整数校验。 */
export const publishedIndexQuerySchema = paginationQuerySchema.merge(publicationScopeSchema).extend({
  limit: z.coerce.number().int().min(1).max(1_000).default(1_000),
});
