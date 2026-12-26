import type {
  CreateNoteBody,
  NoteMetaEntry,
  NotePathItem,
  NotePropertyChanges,
  NoteSource,
  NoteStatus,
  UpdateNoteContentBody,
  UpdateNoteContentResult,
  UpdateNoteSeriesBody,
} from "@shared/contracts/note";
import { ObjectId } from "bson";
import { collectPages, collectUniquePages } from "./collectPages";
import request, { getJson } from "./request";

/** 目录与列表中的笔记摘要，含层级、元数据和正文版本。 */
export interface Note {
  _id: string;
  title: string;
  contentRevision: number;
  parentId?: string | null;
  hasChildren: boolean;
  source: NoteSource;
  status: NoteStatus;
  published: boolean;
  tags: string[];
  author?: string | null;
  date?: string;
  deletedAt?: string | null;
  expiresAt?: string | null;
  cover: string;
  password?: string | null;
  meta: NoteMetaEntry[];
  createdAt?: string;
  updatedAt?: string;
}

/** 标题检索结果可附带可读路径，便于区分同名笔记。 */
export interface SearchNote extends Note {
  pathLabel?: string;
}

/** 详情和编辑草稿使用的笔记，可携带 Markdown 正文。 */
export interface NoteWithContent extends Note {
  content?: string;
}

/** 客户端写入接口收到的是已序列化的笔记内容。 */
export type NoteContentSaveResult = UpdateNoteContentResult<NoteWithContent>;

/** 本地表单允许传入日期对象，序列化为 JSON 时会转换成时间字符串。 */
export type UpdateNotePropertiesInput = NotePropertyChanges<string | Date>;

/**
 * 兼容旧版对象格式的自定义属性。
 * @param meta 按字段名组织的属性值。
 * @returns 按值补全数字或文本类型后的属性列表。
 */
export const recordToMetaEntries = (meta?: Record<string, unknown>): NoteMetaEntry[] =>
  Object.entries(meta ?? {}).map(([key, value]) => ({
    key,
    value,
    type: typeof value === "number" ? "number" : "text",
  }));

/**
 * 在请求前生成本地标识，创建成功后沿用同一个目录节点。
 * @param note 需要覆盖默认值的初始字段。
 * @returns 尚未写入服务端的新笔记。
 */
export const newNote = (note?: Partial<NoteWithContent>): NoteWithContent => ({
  _id: new ObjectId().toHexString(),
  title: "",
  parentId: null,
  hasChildren: false,
  source: "user",
  status: "active",
  published: false,
  tags: [],
  cover: "",
  content: "",
  contentRevision: 0,
  meta: [],
  deletedAt: null,
  expiresAt: null,
  ...note,
});

/**
 * 按创建接口允许的字段提交新笔记。
 * @param data 本地生成的笔记及其初始属性。
 * @returns 服务端确认的笔记记录。
 */
export function createNote(data: CreateNoteBody): Promise<Note> {
  return request("note/create", data);
}

/**
 * @returns 当前账号全部根级笔记。
 */
export const getRootNotes = (): Promise<Note[]> =>
  collectPages((pagination) => getJson("note/roots", pagination));

/**
 * @returns 可供笔记管理和目录计算使用的全部未删除笔记。
 */
export const getAllNotes = (): Promise<Note[]> =>
  collectPages((pagination) => getJson("note/all", pagination));

/**
 * @returns 按最近活动排序的笔记集合。
 */
export const getRecentNotes = (): Promise<Note[]> =>
  collectPages((pagination) => getJson("note/recent", pagination));

/**
 * @returns 按笔记标识去重的回收站列表。
 */
export function getTrashNotes(): Promise<Note[]> {
  return collectUniquePages((pagination) => getJson("note/trash", pagination));
}

/**
 * @param parentId 父笔记。
 * @returns 全部直属子笔记。
 */
export const getDirectChildren = (parentId: string): Promise<Note[]> =>
  collectPages((pagination) => getJson("note/children", { parentId, ...pagination }));

/**
 * 保存正文并保留版本冲突信息，由草稿决定是否需要恢复。
 * @param body 笔记标识、正文及可选的并发校验信息。
 * @returns 已保存的版本或服务端报告的冲突。
 */
export function updateNoteContent(body: UpdateNoteContentBody): Promise<NoteContentSaveResult> {
  return request("note/content", body, "put");
}

/**
 * 只提交发生变化的属性，正文由独立接口按版本写入。
 * @param noteId 目标笔记。
 * @param properties 本次需要写入的属性。
 * @returns 服务端更新后的笔记信息。
 */
export function updateNoteProperties(
  noteId: string,
  properties: UpdateNotePropertiesInput,
): Promise<Note> {
  return request("note/properties", { noteId, ...properties }, "put");
}

/**
 * 仅修改本篇系列，不把编辑器缓存中的其他元数据写回。
 * @param body 笔记标识和新的系列设置。
 * @returns 服务端确认的笔记元数据。
 */
export function updateNoteSeries(body: UpdateNoteSeriesBody): Promise<NoteMetaEntry[]> {
  return request("note/series", body, "put");
}

/**
 * 切换笔记对外发布状态。
 * @param noteId 目标笔记。
 * @param published 是否允许公开访问。
 * @returns 包含最新发布状态的笔记。
 */
export function publishNote(noteId: string, published: boolean): Promise<Note> {
  return request("note/publish", { noteId, published }, "put");
}

/**
 * 将笔记移入回收站，保留恢复入口。
 * @param noteId 待移入回收站的笔记标识。
 * @returns 删除成功时接口返回 null。
 */
export function deleteNote(noteId: string): Promise<null> {
  return request("note/delete", { noteId }, "delete");
}

/**
 * 从回收站恢复笔记。
 * @param noteId 待恢复的笔记标识。
 * @returns 恢复后的笔记，目标已不存在时可能为空。
 */
export function restoreNote(noteId: string): Promise<Note | null> {
  return request("note/restore", { noteId }, "put");
}

/**
 * 永久清理回收站中的笔记，调用方须先确认删除。
 * @param noteId 待清理的笔记标识。
 * @returns 服务端实际清理的记录数。
 */
export function purgeNote(noteId: string): Promise<{ deletedCount: number }> {
  return request("note/purge", { noteId }, "delete");
}

/**
 * 按需加载编辑所需的正文和修订号。
 * @param noteId 当前打开的笔记。
 * @returns 笔记详情，当前账号查不到这篇笔记时为 null。
 */
export function getNoteDetail(noteId: string): Promise<NoteWithContent | null> {
  return getJson("note/detail", { noteId });
}

/**
 * 查询路径，避免为面包屑加载整棵目录树。
 * @param noteId 当前笔记。
 * @returns 按层级排列的祖先标识和标题。
 */
export function getNoteAncestors(noteId: string): Promise<NotePathItem[]> {
  return getJson("note/ancestors", { noteId });
}

/**
 * @param title 搜索标题。
 * @returns 全部匹配项，保留现有搜索交互。
 */
export function searchNotes(title: string): Promise<SearchNote[]> {
  return collectPages((pagination) => request("note/search", { title, ...pagination }));
}
