import { getDirectChildren, getRootNotes } from "@/api/note";
import { sortNoteTreeSiblings } from "@/lib/note/hierarchy";
import { noteKeys } from "@/lib/note/keys";
import { useQuery } from "@tanstack/react-query";

type UseNoteTreeQueryOptions = {
  enabled?: boolean;
};

export const useNoteTreeQuery = (
  ownerId: string,
  parentId: string | null,
  { enabled = true }: UseNoteTreeQueryOptions = {},
) =>
  useQuery({
    queryKey: noteKeys.tree(ownerId, parentId),
    queryFn: async () => {
      const response = parentId
        ? await getDirectChildren(parentId)
        : await getRootNotes();
      return response.data ?? [];
    },
    enabled,
    select: sortNoteTreeSiblings,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
