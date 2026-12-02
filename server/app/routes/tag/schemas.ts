import { z } from "zod/v3";
import { paginationQuerySchema } from "@/common/pagination";
import { NOTE_TAG_COLORS } from "../../../../shared/note-tag-color";

/** 编辑器请求色组时返回标签定义，其余调用沿用名称列表。 */
export const tagListQuerySchema = paginationQuerySchema.extend({ includeColor: z.literal("1").optional() });

export const tagNameBodySchema = z
  .object({
    name: z.string().trim().min(1).max(50),
  })
  .strict();

export type TagNameBody = z.infer<typeof tagNameBodySchema>;

/** 笔记里既有的名称可能超过当前新建上限。 */
export const existingTagBodySchema = tagNameBodySchema.extend({ name: z.string().trim().min(1) });
/** 账号内标签的改色请求。 */
export const tagColorBodySchema = existingTagBodySchema.extend({ color: z.enum(NOTE_TAG_COLORS) });
