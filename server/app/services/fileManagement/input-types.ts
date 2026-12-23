import type { FileListParams, FileTarget } from "@shared/contracts/file";

/** 列表参数经路由校验后，分页、筛选和排序均已填充默认值。 */
export type FileListInput = Required<FileListParams>;

/** 单个移动操作的输入参数 */
export type MoveFileInput = {
  _id: string;
  kind: FileTarget["kind"];
  targetFolderId: string | null;
};

/** 批量移动操作的输入参数 */
export type MoveBatchInput = {
  targets: FileTarget[];
  targetFolderId: string | null;
};
