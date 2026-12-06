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

export type NoteListSnapshot = TreeListSnapshot;

export type NotePropertiesSnapshot = {
  lists: TreeListSnapshot[];
  nextParentId: string | null;
  previousDetail?: NoteWithContent;
};

const getCreatedAtTime = (note: Note) =>
  new Date(note.createdAt ?? 0).getTime() || 0;

const upsertNoteByCreatedAt = (notes: Note[], note: Note) =>
  [note, ...notes.filter((cachedNote) => cachedNote._id !== note._id)].sort(
    (first, second) => getCreatedAtTime(second) - getCreatedAtTime(first),
  );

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

const rollbackTreeLists = (
  queryClient: QueryClient,
  snapshots: TreeListSnapshot[],
) => {
  snapshots.forEach(({ previousNotes, queryKey }) => {
    if (previousNotes !== undefined) {
      queryClient.setQueryData(queryKey, previousNotes);
    }
  });
};

/**
 * 新创建的笔记直接置顶，等待服务端补齐创建时间后在原位更新。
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

  queryClient.setQueryData<Note[]>(queryKey, (old) =>
    old ? [note, ...old.filter((item) => item._id !== note._id)] : old,
  );
  return snapshot;
};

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

  queryClient.setQueryData<Note[]>(queryKey, (old) =>
    old?.filter((note) => note._id !== noteId),
  );
  return snapshot;
};

export const rollbackNoteListSnapshot = (
  queryClient: QueryClient,
  snapshot?: NoteListSnapshot,
) => {
  if (snapshot) rollbackTreeLists(queryClient, [snapshot]);
};

export const applyOptimisticNotePropertiesUpdate = async (
  queryClient: QueryClient,
  authSession: AuthSession,
  { noteId, parentId, properties }: UpdateNotePropertiesVariables,
): Promise<NotePropertiesSnapshot> => {
  const ownerId = authSession.user.id;
  const currentParentId = parentId ?? null;
  const nextParentId = Object.prototype.hasOwnProperty.call(
    properties,
    "parentId",
  )
    ? properties.parentId ?? null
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
  const previousDetail =
    queryClient.getQueryData<NoteWithContent>(detailKey);
  const currentNote =
    lists[0].previousNotes?.find((note) => note._id === noteId) ??
    previousDetail;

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
        old ? upsertNoteByCreatedAt(old, nextNote) : old,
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
export function pickNoteProperties(note: Note, properties: UpdateNotePropertiesVariables["properties"]): Partial<Note> {
  return Object.fromEntries(Object.keys(properties).map(key => [key, note[key as keyof typeof properties]]));
}

export const rollbackOptimisticNotePropertiesUpdate = (
  queryClient: QueryClient,
  ownerId: string,
  noteId: string,
  snapshot: NotePropertiesSnapshot,
  properties: UpdateNotePropertiesVariables["properties"],
) => {
  if (snapshot.lists.length > 1) {
    rollbackTreeLists(queryClient, snapshot.lists);
  } else {
    const previous = snapshot.lists[0].previousNotes?.find(note => note._id === noteId);
    if (previous) patchNoteTreeCache(queryClient, ownerId, snapshot.nextParentId, noteId, pickNoteProperties(previous, properties));
  }
  const previous = snapshot.previousDetail;
  if (previous !== undefined) {
    patchNoteDetailCache(queryClient, ownerId, noteId, pickNoteProperties(previous, properties));
  }
};
