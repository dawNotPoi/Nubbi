import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { atomWithMutation, atomWithQuery } from "jotai-tanstack-query";
import { noteKeys } from "@/lib/note/keys";
import { createTag, deleteTag, getTags } from "../../api/tag";
import { queryClient } from "../../utils/queryClient";

/** @param ownerId 当前账号 ID。@returns 当前账号的标签列表 key。 */
export const tagListQueryKey = (ownerId: string) =>
  ["account", ownerId, "tags", "list"] as const;

/** 标签列表查询 atom，缓存 5 分钟 */
export const tagListAtom = atomWithQuery(() => {
  const authSession = requireSession();
  return {
  queryKey: tagListQueryKey(authSession.user.id),
  queryFn: async () => {
    const response = await getTags();
    return response.data || [];
  },
  staleTime: 5 * 60 * 1000,
  gcTime: 10 * 60 * 1000,
  };
});

/** 创建标签 mutation，成功后刷新标签列表 */
export const createTagAtom = atomWithMutation(() => ({
  mutationFn: ({ name }: { name: string }) => createTag(name),
  onMutate: () => ({ authSession: requireSession() }),
  onSuccess: (_response, _variables, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    queryClient.invalidateQueries({ queryKey: tagListQueryKey(context.authSession.user.id) });
  },
}));

/** 删除标签 mutation，成功后刷新标签列表和相关笔记缓存 */
export const deleteTagAtom = atomWithMutation(() => ({
  mutationFn: ({ name }: { name: string }) => deleteTag(name),
  onMutate: () => ({ authSession: requireSession() }),
  onSuccess: (_response, _variables, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    queryClient.invalidateQueries({ queryKey: tagListQueryKey(context.authSession.user.id) });
    queryClient.invalidateQueries({ queryKey: noteKeys.all(context.authSession.user.id) });
  },
}));
