import { getNoteDetail, getNoteAncestors, type NoteWithContent } from "@/api/note";
import type { NotePathItem } from "@shared/contracts/note";
import { noteKeys } from "@/lib/note/keys";
import { useQuery } from "@tanstack/react-query";

const NOTE_STALE_TIME_MS = 2 * 60 * 1000;
const NOTE_GC_TIME_MS = 5 * 60 * 1000;

/** 进入编辑页后核对发布状态，旧缓存不能代替本次读取结果。 */
export type PublicationCheck = "checking" | "failed" | "ready";

interface NoteDocumentQuery {
  data: NoteWithContent | null | undefined;
  isLoading: boolean;
  publicationCheck: PublicationCheck;
  ancestors: NotePathItem[];
}

/**
 * 正文和祖先路径并行读取，路径加载不会阻止正文就绪。
 * @param ownerId 当前账号 ID。
 * @param noteId 从路由解析出的笔记 ID。
 * @returns 独立缓存的正文、加载状态和根到父级路径。
 */
export function useNoteDocument(ownerId: string, noteId: string): NoteDocumentQuery {
  const { data, isLoading, isFetching, isPaused, isRefetchError } = useQuery({
    queryKey: noteKeys.detail(ownerId, noteId),
    queryFn: () => getNoteDetail(noteId),
    enabled: Boolean(noteId),
    // 首页为最近笔记预读过正文，进入编辑器时仍需核对其他设备的发布与撤回。
    refetchOnMount: "always",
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
  // 离线时查询暂停，不能将上次打开笔记时的缓存当作最新状态。
  const publicationCheck = isFetching ? "checking" : isPaused || isRefetchError ? "failed" : "ready";
  return { data, isLoading, ancestors, publicationCheck };
}
