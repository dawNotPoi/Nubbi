import { getNoteDetail, type Note } from "@/api/note";
import { noteKeys } from "@/lib/note/keys";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { noteExcerpt } from "../model/noteExcerpt";

/**
 * 仅由可见的最近笔记行或卡片读取正文，复用编辑器按账号隔离的详情缓存。
 * @param owner 当前账号标识，未确认账号时暂停请求。
 * @param note 首页展示的笔记摘要。
 * @returns 可直接展示的纯文本摘录或加载、失败与空正文说明。
 */
export function useNoteExcerpt(owner: string, note: Note): string {
  const { data, isPending, isError } = useQuery({
    queryKey: noteKeys.detail(owner, note._id),
    queryFn: () => getNoteDetail(note._id),
    enabled: Boolean(owner),
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });
  const excerpt = useMemo(
    () => noteExcerpt(data?.content ?? "", note.title),
    [data?.content, note.title],
  );
  if (isPending) return "正在读取内容…";
  if (isError) return "打开笔记查看内容";
  return excerpt || "还没有正文，继续写下你的想法";
}
