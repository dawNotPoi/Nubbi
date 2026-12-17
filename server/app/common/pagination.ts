import type { PaginationResult } from "@shared/contracts/pagination";
import { z } from "zod/v3";

/** 分页查询参数：limit 上限 50，offset 从 0 开始 */
export const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().safe().min(1).max(50).default(20),
  offset: z.coerce.number().int().safe().nonnegative().default(0),
});

/** 分页输入类型 */
export type PaginationInput = z.infer<typeof paginationQuerySchema>;

export type { PaginationResult } from "@shared/contracts/pagination";

/**
 * 按实际返回条数计算下一个偏移量，空页终止遍历。
 * @param items 本页记录。
 * @param total 命中过滤条件的记录总数。
 * @param pagination 已校验并填充默认值的分页参数。
 * @returns 带翻页信息的单页结果。
 */
export const buildPaginationResult = <T>(
  items: T[],
  total: number,
  pagination: PaginationInput,
): PaginationResult<T> => {
  const { limit, offset } = pagination;
  const count = items.length;
  const hasMore = count > 0 && offset + count < total;

  return {
    items,
    total,
    count,
    limit,
    offset,
    hasMore,
    nextOffset: hasMore ? offset + count : null,
  };
};
