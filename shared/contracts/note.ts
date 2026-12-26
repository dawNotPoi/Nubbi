/** 区分用户创建和助手写入的笔记。 */
export type NoteSource = "user" | "agent";

/** 收集箱、使用中和归档。发布与回收状态单独记录。 */
export type NoteStatus = "inbox" | "active" | "archived";

/** 祖先路径只返回导航所需的标识和标题。 */
export interface NotePathItem {
  _id: string;
  title: string;
}

/** 自定义属性按名称保存，旧记录可以没有值。 */
export interface NoteMetaEntry {
  key: string;
  value?: unknown;
  type: string;
}

/** 仅替换系列属性，传入 null 时退出系列。 */
export interface UpdateNoteSeriesBody {
  noteId: string;
  series: { name: string; order: number } | null;
}

/** 属性请求只提交改动的字段。父级为 null 表示移回根目录。 */
export interface NotePropertyChanges<TDate = string> {
  title?: string;
  author?: string | null;
  source?: NoteSource;
  status?: NoteStatus;
  tags?: string[];
  parentId?: string | null;
  meta?: NoteMetaEntry[] | Record<string, unknown>;
  cover?: string;
  password?: string | null;
  date?: TDate;
  expiresAt?: TDate | null;
}

/** 创建可附带初始正文，状态和发布标记由服务端设置。 */
export type CreateNoteBody<TDate = string> = Omit<NotePropertyChanges<TDate>, "status"> & {
  _id?: string;
  content?: string;
};

/** 更新已有笔记的属性，正文另走版本校验。 */
export type UpdateNotePropertiesBody<TDate = string> = NotePropertyChanges<TDate> & {
  noteId: string;
};

/** 版本号用于识别并发覆盖，写入标识由服务端原样带回。 */
export type NoteContentOptions = {
  baseContentRevision?: number;
  clientMutationId?: string;
};

/** 保存一篇笔记的正文，标题和其他属性走独立接口。 */
export type UpdateNoteContentBody = NoteContentOptions & {
  noteId: string;
  content: string;
};

/** 写入成功时一定有新版本。发生冲突后再次读取，目标可能已被删除。 */
export type UpdateNoteContentResult<TNote> =
  | {
      accepted: true;
      clientMutationId?: string;
      note: TNote;
    }
  | {
      accepted: false;
      clientMutationId?: string;
      conflict: { serverContentRevision: number };
      note: TNote | null;
    };
