import type { MeetingComment } from "@shared/contracts/meeting";
import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { deleteMeeting, getMeetingComments, type Meeting } from "@/api/meeting";
import { routes } from "@/utils/routes";
import { queryClient } from "@/utils/queryClient";
import { authClient } from "@/lib/auth/auth-client";
import {
  allMeetingQueryKey,
  allMeetingsAtom,
  recentMeetingQueryKey,
} from "@/store/atom/meetingAtom";
import { toast as message } from "@/components/ui/toast";
import { useAtomValue } from "jotai";
import { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

type MeetingAgendaState = {
  meetings: Meeting[];
  loading: boolean;
  currentUserId?: string;
  failed: boolean;
  refresh: () => Promise<void>;
  remove: (id: string) => Promise<void>;
  join: (id: string) => void;
  viewComments: (meeting: Meeting) => Promise<void>;
  comments: MeetingComment[];
  commentLoading: boolean;
  commentModalOpen: boolean;
  commentMeetingTitle: string;
  closeComments: () => void;
};

/**
 * 会议管理页的状态与操作 Hook。
 * 分页聚合和身份隔离沿用会议查询 atom。
 * @returns 会议列表、请求状态、操作及评论弹窗状态。
 */
export const useMeetingAgenda = (): MeetingAgendaState => {
  const navigate = useNavigate();
  const { data: session } = authClient.useSession();
  const user = session?.user;
  const {
    data = [],
    refetch: refetchMeetings,
    isPending: loading,
    isError: failed,
  } = useAtomValue(allMeetingsAtom);
  const commentRequest = useRef(0);
  const [commentModalOpen, setCommentModalOpen] = useState(false);
  const [commentMeetingTitle, setCommentMeetingTitle] = useState("");
  const [comments, setComments] = useState<MeetingComment[]>([]);
  const [commentLoading, setCommentLoading] = useState(false);

  const refresh = useCallback(async (): Promise<void> => {
    await refetchMeetings();
  }, [refetchMeetings]);

  /**
   * 删除会议并刷新缓存，失败继续抛出以保留共享确认框。
   * @param id 待删除的会议 ID。
   * @returns 删除及缓存刷新完成的 Promise。
   */
  const remove = useCallback(async (id: string): Promise<void> => {
    const authSession = requireSession();
    try {
      await deleteMeeting(id);
      if (!isCurrentSession(authSession)) return;
      await queryClient.invalidateQueries({
        queryKey: allMeetingQueryKey(authSession.user.id),
      });
      await queryClient.invalidateQueries({
        queryKey: recentMeetingQueryKey(authSession.user.id),
      });
      message.success("会议已删除");
    } catch (error) {
      if (!isCurrentSession(authSession)) return;
      message.error(error instanceof Error ? error.message : "会议删除失败，请稍后重试");
      throw error;
    }
  }, []);

  /** 跳转到会议房间页面 */
  const join = useCallback(
    (id: string): void => {
      navigate(routes.meeting(id));
    },
    [navigate],
  );

  /**
   * 打开评论弹窗并加载指定会议的评论列表。
   * @param meeting 要查看评论的会议。
   */
  const viewComments = useCallback(async (meeting: Meeting): Promise<void> => {
    const authSession = requireSession();
    const request = ++commentRequest.current;
    setComments([]);
    setCommentLoading(true);
    setCommentMeetingTitle(meeting.title || "未命名会议");
    setCommentModalOpen(true);

    try {
      const entries = await getMeetingComments(meeting._id);
      if (!isCurrentSession(authSession) || request !== commentRequest.current) return;
      setComments(entries);
    } catch (error) {
      if (!isCurrentSession(authSession) || request !== commentRequest.current) return;
      setComments([]);
      message.error(error instanceof Error ? error.message : "评论加载失败，请稍后重试");
    } finally {
      if (isCurrentSession(authSession) && request === commentRequest.current)
        setCommentLoading(false);
    }
  }, []);

  /** 关闭评论弹窗并清空缓存 */
  const closeComments = useCallback((): void => {
    commentRequest.current++;
    setCommentModalOpen(false);
    setComments([]);
  }, []);

  return {
    meetings: data,
    loading,
    currentUserId: user?.id,
    failed,
    refresh,
    remove,
    join,
    viewComments,
    comments,
    commentLoading,
    commentModalOpen,
    commentMeetingTitle,
    closeComments,
  };
};
