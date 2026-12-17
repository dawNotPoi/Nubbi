import type { AuthSession } from "@/lib/auth/auth-client";
import { assertCurrentSession } from "@/lib/auth/auth-navigation";
import type { Note, NoteWithContent } from "@/api/note";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { patchNoteDetailCache, patchNoteTreeCache } from "./cache";
import { noteKeys } from "./keys";
import type { UpdateNotePropertiesVariables } from "./types";

type TreeListSnapshot = {
  previousNotes?: Note[];
  queryKey: QueryKey;
};

/** 记录一次目录更新前的查询键和列表，用于撤销乐观更新。 */
export type NoteListSnapshot = TreeListSnapshot;

/** 编辑属性前的详情和受影响目录，回滚时只还原本次改动。 */
export type NotePropertiesSnapshot = {
  lists: TreeListSnapshot[];
  nextParentId: string | null;
  previousDetail?: NoteWithContent;
};

/**
 * 在本地更新前保留目录原值，便于失败后恢复。
 * @param queryClient 当前应用的查询缓存。
 * @param ownerId 笔记所属账号。
 * @param parentId 需要记录的目录。
 * @returns 目录查询键与更新前的笔记列表。
 */
const snapshotTreeList = (
  queryClient: QueryClient,
  ownerId: string,
  parentId: string | null | undefined,
): TreeListSnapshot => {
  const queryKey = noteKeys.tree(ownerId, parentId ?? null);
  return {
    previousNotes: queryClient.getQueryData<Note[]>(queryKey),
    queryKey,
  };
};

/**
 * 按原查询键逐个恢复移动前的目录列表。
 * @param queryClient 当前应用的查询缓存。
 * @param snapshots 受影响目录的快照。
 * @returns 无返回值。
 */
const rollbackTreeLists = (queryClient: QueryClient, snapshots: TreeListSnapshot[]): void => {
  snapshots.forEach(({ previousNotes, queryKey }) => {
    if (previousNotes !== undefined) {
      queryClient.setQueryData(queryKey, previousNotes);
    }
  });
};

/**
 * 给目录中的新笔记临时补齐创建时间，保存成功后由服务端时间覆盖。
 * @param queryClient 当前账号的查询缓存。
 * @param authSession 发起创建的认证会话。
 * @param note 带有最终 ID 的新笔记。
 * @returns 本次更新前的目录快照。
 */
export const optimisticPrependNoteToList = async (
  queryClient: QueryClient,
  authSession: AuthSession,
  note: NoteWithContent,
): Promise<NoteListSnapshot> => {
  const ownerId = authSession.user.id;
  const parentId = note.parentId ?? null;
  const queryKey = noteKeys.tree(ownerId, parentId);
  await queryClient.cancelQueries({ queryKey });
  assertCurrentSession(authSession);
  const snapshot = snapshotTreeList(queryClient, ownerId, parentId);

  const pendingNote = { ...note, createdAt: note.createdAt ?? new Date().toISOString() };
  queryClient.setQueryData<Note[]>(queryKey, (old) =>
    old ? [pendingNote, ...old.filter((item) => item._id !== note._id)] : old,
  );
  return snapshot;
};

/**
 * 保存原目录后提前移除笔记，写入失败时可恢复。
 * @param queryClient 当前应用的查询缓存。
 * @param authSession 操作开始时的账号会话。
 * @param parentId 所在目录，根级笔记没有父节点。
 * @param noteId 要移出的笔记。
 * @returns 移除前的列表快照。
 */
export const optimisticRemoveNoteFromList = async (
  queryClient: QueryClient,
  authSession: AuthSession,
  parentId: string | null | undefined,
  noteId: string,
): Promise<NoteListSnapshot> => {
  const ownerId = authSession.user.id;
  const queryKey = noteKeys.tree(ownerId, parentId ?? null);
  await queryClient.cancelQueries({ queryKey });
  assertCurrentSession(authSession);
  const snapshot = snapshotTreeList(queryClient, ownerId, parentId);

  queryClient.setQueryData<Note[]>(queryKey, (old) => old?.filter((note) => note._id !== noteId));
  return snapshot;
};

/**
 * 仅在有旧数据时恢复本次操作影响的目录列表。
 * @param queryClient 当前应用的查询缓存。
 * @param snapshot 乐观更新前的列表快照。
 * @returns 无返回值。
 */
export const rollbackNoteListSnapshot = (
  queryClient: QueryClient,
  snapshot?: NoteListSnapshot,
): void => {
  if (snapshot) rollbackTreeLists(queryClient, [snapshot]);
};

/**
 * 属性更新可能引起跨目录移动，预先保存受影响的目录和详情。
 * @param queryClient 当前应用的查询缓存。
 * @param authSession 操作开始时的账号会话。
 * @param variables 目标笔记、原目录及待更新属性。
 * @returns 回滚本次更新需要的快照。
 */
export const applyOptimisticNotePropertiesUpdate = async (
  queryClient: QueryClient,
  authSession: AuthSession,
  { noteId, parentId, properties }: UpdateNotePropertiesVariables,
): Promise<NotePropertiesSnapshot> => {
  const ownerId = authSession.user.id;
  const currentParentId = parentId ?? null;
  const nextParentId = Object.prototype.hasOwnProperty.call(properties, "parentId")
    ? (properties.parentId ?? null)
    : currentParentId;
  const currentKey = noteKeys.tree(ownerId, currentParentId);
  const nextKey = noteKeys.tree(ownerId, nextParentId);
  const detailKey = noteKeys.detail(ownerId, noteId);
  const moved = currentParentId !== nextParentId;

  await Promise.all([
    queryClient.cancelQueries({ queryKey: currentKey }),
    ...(moved ? [queryClient.cancelQueries({ queryKey: nextKey })] : []),
    queryClient.cancelQueries({ queryKey: detailKey }),
  ]);
  assertCurrentSession(authSession);

  const lists = [snapshotTreeList(queryClient, ownerId, currentParentId)];
  if (moved) lists.push(snapshotTreeList(queryClient, ownerId, nextParentId));
  const previousDetail = queryClient.getQueryData<NoteWithContent>(detailKey);
  const currentNote = lists[0].previousNotes?.find((note) => note._id === noteId) ?? previousDetail;

  if (moved) {
    queryClient.setQueryData<Note[]>(currentKey, (old) =>
      old?.filter((note) => note._id !== noteId),
    );
    if (currentNote) {
      const nextNote = {
        ...currentNote,
        ...properties,
        parentId: nextParentId,
      } as Note;
      queryClient.setQueryData<Note[]>(nextKey, (old) =>
        old ? [nextNote, ...old.filter((item) => item._id !== noteId)] : old,
      );
    }
  } else {
    patchNoteTreeCache(queryClient, ownerId, currentParentId, noteId, properties);
  }
  patchNoteDetailCache(queryClient, ownerId, noteId, properties);

  return { lists, nextParentId, previousDetail };
};

/**
 * 从详情快照中仅取本次属性请求涉及的字段。
 * @param note 返回或回滚所用的笔记快照。
 * @param properties 实际提交的属性。
 * @returns 可独立合并的属性补丁。
 */
export function pickNoteProperties(
  note: Note,
  properties: UpdateNotePropertiesVariables["properties"],
): Partial<Note> {
  return Object.fromEntries(
    Object.keys(properties).map((key) => [key, note[key as keyof typeof properties]]),
  );
}

/**
 * 移动失败时还原目录，普通编辑失败时只撤回本次修改的字段。
 * @param queryClient 当前应用的查询缓存。
 * @param ownerId 记录所属账号。
 * @param noteId 本次编辑的笔记。
 * @param snapshot 更新前受影响的目录与详情。
 * @param properties 本次提交的属性，用于限定回滚范围。
 * @returns 无返回值。
 */
export const rollbackOptimisticNotePropertiesUpdate = (
  queryClient: QueryClient,
  ownerId: string,
  noteId: string,
  snapshot: NotePropertiesSnapshot,
  properties: UpdateNotePropertiesVariables["properties"],
): void => {
  if (snapshot.lists.length > 1) {
    rollbackTreeLists(queryClient, snapshot.lists);
  } else {
    const previous = snapshot.lists[0].previousNotes?.find((note) => note._id === noteId);
    if (previous)
      patchNoteTreeCache(
        queryClient,
        ownerId,
        snapshot.nextParentId,
        noteId,
        pickNoteProperties(previous, properties),
      );
  }
  const previous = snapshot.previousDetail;
  if (previous !== undefined) {
    patchNoteDetailCache(queryClient, ownerId, noteId, pickNoteProperties(previous, properties));
  }
};
