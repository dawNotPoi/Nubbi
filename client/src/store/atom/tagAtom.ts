import { assertCurrentSession, requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { getDefaultTagColor, type NoteTagColor } from "@shared/note-tag-color";
import { atomWithMutation, atomWithQuery } from "jotai-tanstack-query";
import { atom, type Atom } from "jotai";
import { noteKeys } from "@/lib/note/keys";
import { createTag, deleteTag, getTags, updateTagColor } from "../../api/tag";
import { queryClient } from "../../utils/queryClient";

/**
 * @param ownerId 当前账号 ID。
 * @returns 当前账号的标签列表 key。
 */
export const tagListQueryKey = (ownerId: string): readonly ["account", string, "tags", "list"] =>
  ["account", ownerId, "tags", "list"] as const;

/** 标签列表查询 atom，缓存 5 分钟 */
export const tagCatalogAtom = atomWithQuery(() => {
  const authSession = requireSession();
  return {
    queryKey: tagListQueryKey(authSession.user.id),
    queryFn: getTags,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  };
});

/** 共享整份目录的颜色索引，列表内的标签按名称直接读取。 */
const tagColorsAtom = atom(
  (get) => new Map(get(tagCatalogAtom).data?.map(({ name, color }) => [name, color] as const)),
);

/**
 * 按标签名称订阅颜色，未登记的标签继续使用稳定的默认色。
 * @param name 标识标签的完整名称。
 * @returns 单个标签持有的颜色订阅，其他标签改色不会改变它的值。
 */
export function createTagColorAtom(name: string): Atom<NoteTagColor> {
  return atom((get) => get(tagColorsAtom).get(name) ?? getDefaultTagColor(name));
}

/** 选择器只订阅可用名称，笔记保存时仍提交名称数组。 */
export const tagNamesAtom = atom((get) => Array.from(get(tagColorsAtom).keys()));

/** 创建标签 mutation，成功后刷新标签列表 */
export const createTagAtom = atomWithMutation(() => ({
  mutationFn: ({ name }: { name: string }) => createTag(name),
  onMutate: () => ({ authSession: requireSession() }),
  onSuccess: (_response, _variables, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    return queryClient.invalidateQueries({
      queryKey: tagListQueryKey(context.authSession.user.id),
    });
  },
}));

type TagEdit =
  | { action: "delete"; names: string[] }
  | { action: "color"; names: string[]; color: NoteTagColor };

/** 逐项写入当前账号，一轮操作统一刷新缓存，并返回可重试的失败项。 */
export const editTagsAtom = atomWithMutation(() => ({
  mutationFn: async (edit: TagEdit) => {
    const session = requireSession();
    const saved: string[] = [];
    const failed: string[] = [];
    for (const name of edit.names) {
      assertCurrentSession(session);
      try {
        if (edit.action === "delete") await deleteTag(name);
        else await updateTagColor({ name, color: edit.color });
        saved.push(name);
      } catch {
        failed.push(name);
      }
    }
    assertCurrentSession(session);
    return { saved, failed };
  },
  onMutate: () => ({ authSession: requireSession() }),
  onSuccess: (_result, edit, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    const owner = context.authSession.user.id;
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: tagListQueryKey(owner) }),
      edit.action === "delete" && queryClient.invalidateQueries({ queryKey: noteKeys.all(owner) }),
    ]);
  },
}));
