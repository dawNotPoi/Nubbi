import { getNoteDetail, getNoteAncestors, type NoteWithContent } from "@/api/note";
import type { NotePathItem } from "@shared/contracts/note";
import { noteKeys } from "@/lib/note/keys";
import { hashKey, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useState } from "react";
import { ApiRequestError } from "@/api/request";

const NOTE_STALE_TIME_MS = 2 * 60 * 1000;
const NOTE_GC_TIME_MS = 5 * 60 * 1000;

/** 进入编辑页后核对发布状态，旧缓存不能代替本次读取结果。 */
export type PublicationCheck = "checking" | "failed" | "ready";

interface NoteDocumentQuery {
  data: NoteWithContent | null | undefined;
  isLoading: boolean;
  failed: boolean;
  retry: () => void;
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
  const client = useQueryClient();
  const [verified, setVerified] = useState(false);
  const { data, isFetching, isPaused, isError, refetch } = useQuery({
    queryKey: noteKeys.detail(ownerId, noteId),
    queryFn: async () => {
      try {
        return await getNoteDetail(noteId);
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 404) return null;
        throw error;
      }
    },
    enabled: Boolean(noteId),
    // 首页为最近笔记预读过正文，进入编辑器时仍需核对其他设备的发布与撤回。
    refetchOnMount: "always",
    staleTime: NOTE_STALE_TIME_MS,
    gcTime: NOTE_GC_TIME_MS,
  });
  // 乐观写入也会递增查询的更新时间，只有本次进入后真正完成的详情读取才能解除发布门禁。
  useLayoutEffect(() => {
    const cache = client.getQueryCache();
    const queryHash = hashKey(noteKeys.detail(ownerId, noteId));
    return cache.subscribe((event) => {
      if (event.type !== "updated" || event.query.queryHash !== queryHash) return;
      if (event.action.type === "error") setVerified(false);
      if (event.action.type === "success" && !event.action.manual) setVerified(true);
    });
  }, [client, noteId, ownerId]);

  // 草稿或标签写入会取消在途详情请求，取消不等于核对成功。
  const failed = isPaused || isError;
  useEffect(() => {
    if (noteId && !verified && !isFetching && !failed) void refetch({ cancelRefetch: false });
  }, [failed, isFetching, noteId, refetch, verified]);

  const { data: ancestors = [], refetch: retryPath } = useQuery({
    queryKey: noteKeys.ancestors(ownerId, noteId),
    queryFn: () => getNoteAncestors(noteId),
    enabled: Boolean(noteId),
    staleTime: NOTE_STALE_TIME_MS,
    gcTime: NOTE_GC_TIME_MS,
  });
  // 离线时查询暂停，不能将上次打开笔记时的缓存当作最新状态。
  const publicationCheck = failed ? "failed" : isFetching || !verified ? "checking" : "ready";
  return {
    data: data?.deletedAt ? null : data,
    isLoading: Boolean(noteId) && data == null && isFetching,
    failed,
    ancestors,
    publicationCheck,
    retry: () => {
      void refetch();
      void retryPath();
    },
  };
}
