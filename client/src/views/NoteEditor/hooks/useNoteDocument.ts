import { getNoteDetail, getNoteAncestors, type NoteWithContent } from "@/api/note";
import type { NotePathItem } from "@shared/contracts/note";
import { noteKeys } from "@/lib/note/keys";
import { useQuery } from "@tanstack/react-query";

const NOTE_STALE_TIME_MS = 2 * 60 * 1000;
const NOTE_GC_TIME_MS = 5 * 60 * 1000;

interface NoteDocumentQuery {
  data: NoteWithContent | null | undefined;
  isLoading: boolean;
  ancestors: NotePathItem[];
}

/**
 * 正文和祖先路径并行读取，路径加载不会阻止正文就绪。
 * @param ownerId 当前账号 ID。
 * @param noteId 从路由解析出的笔记 ID。
 * @returns 独立缓存的正文、加载状态和根到父级路径。
 */
export function useNoteDocument(ownerId: string, noteId: string): NoteDocumentQuery {
  const { data, isLoading } = useQuery({
    queryKey: noteKeys.detail(ownerId, noteId),
    queryFn: () => getNoteDetail(noteId),
    enabled: Boolean(noteId),
    staleTime: NOTE_STALE_TIME_MS,
    gcTime: NOTE_GC_TIME_MS,
  });
  const { data: ancestors = [] } = useQuery({
    queryKey: noteKeys.ancestors(ownerId, noteId),
    queryFn: () => getNoteAncestors(noteId),
    enabled: Boolean(noteId),
    staleTime: NOTE_STALE_TIME_MS,
    gcTime: NOTE_GC_TIME_MS,
  });
  return { data, isLoading, ancestors };
}
