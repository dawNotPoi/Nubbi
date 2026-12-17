import { getDirectChildren, getRootNotes, type Note } from "@/api/note";
import { sortNoteTreeSiblings } from "@/lib/note/hierarchy";
import { noteKeys } from "@/lib/note/keys";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

type UseNoteTreeQueryOptions = {
  enabled?: boolean;
};

/**
 * 以账号和父级隔离树节点缓存，展开时只加载直属子项。
 * @param ownerId 当前账号。
 * @param parentId 父笔记标识，根目录为 null。
 * @param options 是否启用当前层级的查询。
 * @returns 该层目录的查询状态和笔记列表。
 */
export const useNoteTreeQuery = (
  ownerId: string,
  parentId: string | null,
  { enabled = true }: UseNoteTreeQueryOptions = {},
): UseQueryResult<Note[]> =>
  useQuery({
    queryKey: noteKeys.tree(ownerId, parentId),
    queryFn: () => (parentId ? getDirectChildren(parentId) : getRootNotes()),
    enabled,
    select: sortNoteTreeSiblings,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
