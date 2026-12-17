import { requireSession, assertCurrentSession } from "@/lib/auth/auth-navigation";
import type { PaginationResult, PaginationParams } from "@shared/contracts/pagination";

type PageLoader<T> = (pagination: PaginationParams) => Promise<PaginationResult<T>>;

/**
 * 为树和选择器保留完整集合语义，每次请求仍遵守服务端分页上限。
 * 账号切换或任意一页失败时拒绝整个结果，避免拼接不同账号或不完整的数据。
 * @param loadPage 当前页读取函数。
 * @returns 合并后的全部记录。
 */
export async function collectPages<T>(loadPage: PageLoader<T>): Promise<T[]> {
  const authSession = requireSession();
  const items: T[] = [];
  let offset = 0;
  while (true) {
    const page = await loadPage({ limit: 50, offset });
    assertCurrentSession(authSession);
    if (
      !page ||
      !Array.isArray(page.items) ||
      page.offset !== offset ||
      page.count !== page.items.length ||
      page.count > 50 ||
      typeof page.hasMore !== "boolean"
    ) {
      throw new Error("列表分页响应无效");
    }
    items.push(...page.items);
    if (!page.hasMore) return items;
    if (!page.count || page.nextOffset !== offset + page.count) {
      throw new Error("列表分页未向前推进");
    }
    offset = page.nextOffset;
  }
}

/**
 * 分页过程中有插入或删除时，同一条记录可能跨页重复。保留首次顺序和最后读到的内容。
 * @param loadPage 读取单页记录的接口。
 * @returns 按记录标识去重的完整集合。
 */
export async function collectUniquePages<T extends { _id: string }>(
  loadPage: PageLoader<T>,
): Promise<T[]> {
  const items = await collectPages(loadPage);
  const itemsById = new Map(items.map((item) => [item._id, item]));
  return Array.from(itemsById.values());
}
