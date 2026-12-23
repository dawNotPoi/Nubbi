/** 列表请求可以省略分页参数，默认值由服务端统一填充。 */
export type PaginationParams = {
  limit?: number;
  offset?: number;
};

/** 单页记录及下一次查询位置。末页的 nextOffset 为 null。 */
export type PaginationResult<T> = {
  items: T[];
  total: number;
  count: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  nextOffset: number | null;
};
