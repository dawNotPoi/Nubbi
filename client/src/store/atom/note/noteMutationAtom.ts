import type { AuthSession } from "@/lib/auth/auth-client";
import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { atomWithMutation } from "jotai-tanstack-query";
import {
  applyOptimisticNoteContentUpdate,
  applySuccessfulNoteContentUpdate,
  patchNoteAcrossCaches,
  patchNoteDetailCache,
  replaceNoteInTreeCache,
} from "@/lib/note/cache";
import { noteKeys } from "@/lib/note/keys";
import {
  applyOptimisticNotePropertiesUpdate,
  optimisticPrependNoteToList,
  optimisticRemoveNoteFromList,
  pickNoteProperties,
  rollbackNoteListSnapshot,
  rollbackOptimisticNotePropertiesUpdate,
} from "@/lib/note/optimisticCache";
import type {
  CreateNoteVariables,
  DeleteNoteVariables,
  UpdateNoteContentVariables,
  UpdateNotePropertiesVariables,
} from "@/lib/note/types";
import {
  createNote,
  deleteNote,
  publishNote,
  updateNoteContent,
  updateNoteProperties,
} from "../../../api/note";
import { queryClient } from "../../../utils/queryClient";
import { tagListQueryKey } from "../tagAtom";

/** 统一失效树列表、全部列表和最近编辑三处缓存 */
const invalidateTreeLists = (authSession: AuthSession): void => {
  queryClient.invalidateQueries({ queryKey: noteKeys.treeRoot(authSession.user.id) });
  queryClient.invalidateQueries({ queryKey: noteKeys.allLists(authSession.user.id) });
  queryClient.invalidateQueries({ queryKey: noteKeys.recent(authSession.user.id) });
};

/**
 * 创建笔记 mutation。
 * onMutate 乐观插入树列表，成功后替换占位笔记并刷新列表，失败回滚快照。
 */
export const createNoteAtom = atomWithMutation(() => ({
  mutationFn: ({ note }: CreateNoteVariables) => createNote(note),
  onMutate: async ({ note }) => {
    const authSession = requireSession();
    const snapshot = await optimisticPrependNoteToList(
      queryClient,
      authSession,
      note,
    );
    return { authSession, snapshot };
  },
  onError: (error, variables, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    rollbackNoteListSnapshot(queryClient, context.snapshot);
    queryClient.removeQueries({
      exact: true,
      queryKey: noteKeys.detail(context.authSession.user.id, variables.note._id),
    });
    queryClient.removeQueries({
      exact: true,
      queryKey: noteKeys.ancestors(context.authSession.user.id, variables.note._id),
    });
    invalidateTreeLists(context.authSession);
    console.error("create Note error", error);
  },
  onSuccess: (response, variables, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    const nextNote = response.data || variables.note;
    if (nextNote.tags.length) {
      queryClient.invalidateQueries({ queryKey: tagListQueryKey(context.authSession.user.id) });
    }
    replaceNoteInTreeCache(
      queryClient,
      context.authSession.user.id,
      nextNote.parentId ?? null,
      nextNote,
    );
    queryClient.setQueryData(noteKeys.detail(context.authSession.user.id, variables.note._id), {
      ...variables.note,
      ...response.data,
    });
    invalidateTreeLists(context.authSession);
  },
}));

/**
 * 删除单篇笔记 mutation。
 * onMutate 乐观从树列表移除，成功后清理 detail/ancestors/tree 缓存。
 */
export const deleteSingleNoteAtom = atomWithMutation(() => ({
  mutationFn: ({ noteId }: DeleteNoteVariables) => deleteNote(noteId),
  onMutate: async ({ noteId, parentId }) => {
    const authSession = requireSession();
    const snapshot = await optimisticRemoveNoteFromList(
      queryClient,
      authSession,
      parentId,
      noteId,
    );
    return { authSession, snapshot };
  },
  onError: (error, _variables, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    rollbackNoteListSnapshot(queryClient, context.snapshot);
    queryClient.invalidateQueries({ queryKey: noteKeys.treeRoot(context.authSession.user.id) });
    console.error("delete Note error", error);
  },
  onSuccess: (_data, variables, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    const ownerId = context.authSession.user.id;
    queryClient.removeQueries({
      exact: true,
      queryKey: noteKeys.detail(ownerId, variables.noteId),
    });
    queryClient.removeQueries({
      exact: true,
      queryKey: noteKeys.ancestors(ownerId, variables.noteId),
    });
    queryClient.removeQueries({
      exact: true,
      queryKey: noteKeys.tree(ownerId, variables.noteId),
    });
    invalidateTreeLists(context.authSession);
    queryClient.invalidateQueries({ queryKey: noteKeys.ancestorsRoot(ownerId) });
    queryClient.invalidateQueries({
      queryKey: [...noteKeys.lists(ownerId), "trash"],
    });
  },
}));

/** 发布/取消发布笔记 mutation，成功后 patch 详情缓存 */
export const publishNoteAtom = atomWithMutation(() => ({
  mutationFn: ({ noteId, published }: { noteId: string; published: boolean }) =>
    publishNote(noteId, published),
  onMutate: () => ({ authSession: requireSession() }),
  onSuccess: (response, variables, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    if (response.data) {
      patchNoteDetailCache(
        queryClient,
        context.authSession.user.id,
        variables.noteId,
        { published: response.data.published, updatedAt: response.data.updatedAt },
      );
    }
    queryClient.invalidateQueries({ queryKey: noteKeys.allLists(context.authSession.user.id) });
    queryClient.invalidateQueries({ queryKey: noteKeys.recent(context.authSession.user.id) });
  },
}));

/**
 * 更新笔记正文 mutation。
 * onMutate 乐观更新 updatedAt，成功后用服务端返回结果修正详情。
 */
export const updateNoteContentAtom = atomWithMutation(() => ({
  mutationFn: ({
    baseContentRevision,
    clientMutationId,
    content,
    noteId,
  }: UpdateNoteContentVariables) =>
    updateNoteContent(noteId, {
      baseContentRevision,
      clientMutationId,
      content,
    }),
  onMutate: async ({ noteId }) => {
    const authSession = requireSession();
    await applyOptimisticNoteContentUpdate(queryClient, authSession, noteId);
    return { authSession };
  },
  onError: (error, variables, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    queryClient.invalidateQueries({ queryKey: noteKeys.allLists(context.authSession.user.id) });
    queryClient.invalidateQueries({
      queryKey: noteKeys.detail(context.authSession.user.id, variables.noteId),
    });
    console.error("update Note content error", error);
  },
  onSuccess: (response, variables, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    applySuccessfulNoteContentUpdate(
      queryClient,
      context.authSession.user.id,
      variables.noteId,
      response.data,
    );
  },
}));

/**
 * 更新笔记属性 mutation。
 * onMutate 处理父节点移动的双列表快照，失败精确回滚。
 */
export const updateNotePropertiesAtom = atomWithMutation(() => ({
  mutationFn: ({ noteId, properties }: UpdateNotePropertiesVariables) =>
    updateNoteProperties(noteId, properties),
  onMutate: async (variables) => {
    const authSession = requireSession();
    const snapshot = await applyOptimisticNotePropertiesUpdate(
      queryClient,
      authSession,
      variables,
    );
    return { authSession, snapshot };
  },
  onError: (error, variables, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    rollbackOptimisticNotePropertiesUpdate(
      queryClient,
      context.authSession.user.id,
      variables.noteId,
      context.snapshot,
      variables.properties,
    );
    queryClient.invalidateQueries({ queryKey: noteKeys.treeRoot(context.authSession.user.id) });
    queryClient.invalidateQueries({
      queryKey: noteKeys.detail(context.authSession.user.id, variables.noteId),
    });
    console.error("update Note properties error", error);
  },
  onSuccess: (response, variables, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    const ownerId = context.authSession.user.id;
    if (response.data) {
      // 标签已在本地更新；属性接口返回的整篇笔记可能早于下一次点击。
      const confirmed = pickNoteProperties(response.data, variables.properties);
      delete confirmed.tags;
      patchNoteAcrossCaches(
        queryClient,
        ownerId,
        context.snapshot.nextParentId ?? variables.parentId,
        variables.noteId,
        confirmed,
      );
    }
    if (Object.prototype.hasOwnProperty.call(variables.properties, "parentId")) {
      queryClient.invalidateQueries({ queryKey: noteKeys.treeRoot(ownerId) });
    }
    if (variables.properties.tags?.length) {
      queryClient.invalidateQueries({ queryKey: tagListQueryKey(ownerId) });
    }
    queryClient.invalidateQueries({ queryKey: noteKeys.allLists(ownerId) });
    queryClient.invalidateQueries({ queryKey: noteKeys.recent(ownerId) });
    queryClient.invalidateQueries({ queryKey: noteKeys.ancestorsRoot(ownerId) });
  },
}));
