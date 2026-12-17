import type { AuthSession } from "@/lib/auth/auth-client";
import { assertCurrentSession } from "@/lib/auth/auth-navigation";
import {
  recordToMetaEntries,
  type Note,
  type NoteWithContent,
  type NoteContentSaveResult,
} from "@/api/note";
import type { QueryClient } from "@tanstack/react-query";
import { noteKeys } from "./keys";

type NoteCachePatch = Omit<Partial<NoteWithContent>, "date" | "expiresAt" | "meta"> & {
  date?: string | Date;
  expiresAt?: string | Date | null;
  meta?: NoteWithContent["meta"] | Record<string, unknown>;
};

/**
 * 将日期和旧版属性转换为缓存格式，区分字段缺失与显式清空。
 * @param patch 编辑器传入的局部属性。
 * @returns 只包含本次传入字段的缓存补丁。
 */
const normalizeNotePatch = (patch: NoteCachePatch): Partial<NoteWithContent> => {
  const { date, expiresAt, meta, ...restPatch } = patch;
  const normalizedPatch: Partial<NoteWithContent> = { ...restPatch };

  if (Object.prototype.hasOwnProperty.call(patch, "date")) {
    normalizedPatch.date = date instanceof Date ? date.toISOString() : date;
  }
  if (Object.prototype.hasOwnProperty.call(patch, "expiresAt")) {
    normalizedPatch.expiresAt = expiresAt instanceof Date ? expiresAt.toISOString() : expiresAt;
  }
  if (Object.prototype.hasOwnProperty.call(patch, "meta")) {
    normalizedPatch.meta = meta && !Array.isArray(meta) ? recordToMetaEntries(meta) : meta;
  }

  return normalizedPatch;
};

/** 目录项保留摘要，正文只进入详情缓存。 */
const withoutContent = <T extends Partial<NoteWithContent>>(value: T): T => {
  const nextValue = { ...value };
  delete nextValue.content;
  return nextValue;
};

/**
 * 只修改已有目录项，避免用不完整数据创建新列表。
 * @param queryClient 当前应用的查询缓存。
 * @param ownerId 记录所属账号。
 * @param parentId 所在目录，根级笔记没有父节点。
 * @param noteId 本次编辑的笔记。
 * @param patch 仅覆盖指定的属性。
 * @returns 无返回值。
 */
export const patchNoteTreeCache = (
  queryClient: QueryClient,
  ownerId: string,
  parentId: string | null | undefined,
  noteId: string,
  patch: NoteCachePatch,
): void => {
  const listPatch = withoutContent(normalizeNotePatch(patch));
  queryClient.setQueryData<Note[]>(noteKeys.tree(ownerId, parentId ?? null), (old) =>
    old?.map((note) => (note._id === noteId ? ({ ...note, ...listPatch } as Note) : note)),
  );
};

/**
 * 更新已加载的笔记详情，保留其他字段。
 * @param queryClient 当前应用的查询缓存。
 * @param ownerId 记录所属账号。
 * @param noteId 本次编辑的笔记。
 * @param patch 仅覆盖指定的属性。
 * @returns 无返回值。
 */
export const patchNoteDetailCache = (
  queryClient: QueryClient,
  ownerId: string,
  noteId: string,
  patch: NoteCachePatch,
): void => {
  const normalizedPatch = normalizeNotePatch(patch);
  queryClient.setQueryData<NoteWithContent>(noteKeys.detail(ownerId, noteId), (old) =>
    old ? { ...old, ...normalizedPatch } : old,
  );
};

/**
 * 同步更新目录和详情中的同一篇笔记。
 * @param queryClient 当前应用的查询缓存。
 * @param ownerId 记录所属账号。
 * @param parentId 所在目录，根级笔记没有父节点。
 * @param noteId 本次编辑的笔记。
 * @param patch 仅覆盖指定的属性。
 * @returns 无返回值。
 */
export const patchNoteAcrossCaches = (
  queryClient: QueryClient,
  ownerId: string,
  parentId: string | null | undefined,
  noteId: string,
  patch: NoteCachePatch,
): void => {
  patchNoteTreeCache(queryClient, ownerId, parentId, noteId, patch);
  patchNoteDetailCache(queryClient, ownerId, noteId, patch);
};

/**
 * 用请求确认后的记录替换目录项，避免将正文存入列表。
 * @param queryClient 当前应用的查询缓存。
 * @param ownerId 记录所属账号。
 * @param parentId 所在目录，根级笔记没有父节点。
 * @param note 服务端确认的笔记。
 * @returns 无返回值。
 */
export const replaceNoteInTreeCache = (
  queryClient: QueryClient,
  ownerId: string,
  parentId: string | null | undefined,
  note: Note,
): void => {
  const listNote = withoutContent(note) as Note;
  queryClient.setQueryData<Note[]>(noteKeys.tree(ownerId, parentId ?? null), (old) =>
    old?.map((cachedNote) =>
      cachedNote._id === note._id ? { ...cachedNote, ...listNote } : cachedNote,
    ),
  );
};

/**
 * 写入开始前暂停可能覆盖本次更新的查询，并预先更新修改时间。
 * @param queryClient 当前应用的查询缓存。
 * @param authSession 操作开始时的账号会话。
 * @param noteId 本次编辑的笔记。
 * @returns 完成缓存准备后结束。
 */
export const applyOptimisticNoteContentUpdate = async (
  queryClient: QueryClient,
  authSession: AuthSession,
  noteId: string,
): Promise<void> => {
  const ownerId = authSession.user.id;
  const detailKey = noteKeys.detail(ownerId, noteId);
  await queryClient.cancelQueries({ queryKey: detailKey });
  assertCurrentSession(authSession);
  const detail = queryClient.getQueryData<NoteWithContent>(detailKey);
  const statusPatch = detail?.status === "inbox" ? { status: "active" as const } : {};

  patchNoteDetailCache(queryClient, ownerId, noteId, {
    updatedAt: new Date().toISOString(),
    ...statusPatch,
  });
};

/**
 * 用服务端结果校准正文和修订号，通知相关列表重新查询。
 * @param queryClient 当前应用的查询缓存。
 * @param ownerId 记录所属账号。
 * @param noteId 本次编辑的笔记。
 * @param result 写入响应，发生版本冲突时也可能携带当前笔记。
 * @returns 无返回值。
 */
export const applySuccessfulNoteContentUpdate = (
  queryClient: QueryClient,
  ownerId: string,
  noteId: string,
  result?: NoteContentSaveResult,
): void => {
  if (result?.note) {
    const { content, contentRevision, updatedAt, status } = result.note;
    patchNoteDetailCache(queryClient, ownerId, noteId, {
      content,
      contentRevision,
      updatedAt,
      status,
    });
  }
  queryClient.invalidateQueries({ queryKey: noteKeys.allLists(ownerId) });
  queryClient.invalidateQueries({ queryKey: noteKeys.recent(ownerId) });
};
