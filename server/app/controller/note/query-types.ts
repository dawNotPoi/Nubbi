import type { PaginationResult } from "@/common/pagination";
import type { NoteDocument, NoteEntity } from "@/models/note";
import type { FlattenMaps, Types } from "mongoose";

/** 列表查询不读取正文。 */
export type NoteListDocument = Omit<NoteDocument, "content">;

/** 搜索结果保留数据库标识和可读的上级路径。 */
export type NoteSearchItem = Omit<
  FlattenMaps<NoteEntity>,
  "content"
> & {
  _id: Types.ObjectId;
  pathLabel: string;
};

/** 列表与树节点共用的笔记摘要分页。 */
export type NotePaginationResult = PaginationResult<NoteListDocument>;
