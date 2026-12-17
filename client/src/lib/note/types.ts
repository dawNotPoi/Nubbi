import type { NoteWithContent, UpdateNotePropertiesInput } from "@/api/note";

/** 创建时保留本地笔记标识，便于在请求返回前显示目录项。 */
export type CreateNoteVariables = {
  note: NoteWithContent;
};

/** 删除时携带原父级，便于同步目录缓存。 */
export type DeleteNoteVariables = {
  noteId: string;
  parentId: string | null | undefined;
};

/** 属性写入需要笔记 ID、原父级和本次变更的字段。 */
export type UpdateNotePropertiesVariables = {
  noteId: string;
  parentId: string | null | undefined;
  properties: UpdateNotePropertiesInput;
};

/** 指定更新哪篇笔记的缓存以及需要覆盖的字段。 */
export type PatchNoteCacheVariables = {
  noteId: string;
  parentId: string | null | undefined;
  properties: Partial<NoteWithContent>;
};

/** 编辑器区分本地待处理、保存中、完成、失败与冲突。 */
export type NoteSaveStatus = "idle" | "saving" | "saved" | "error" | "conflict";
