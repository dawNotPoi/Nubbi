import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import {
  createMeeting,
  getMeeting,
  getMeetingList,
  type MeetingType,
} from "@/api/meeting";
import { queryClient } from "@/utils/queryClient";

import { atomWithMutation, atomWithQuery } from "jotai-tanstack-query";

/** @param ownerId 当前账号 ID。@returns 当前账号近期会议 key。 */
export const recentMeetingQueryKey = (ownerId: string) =>
  ["account", ownerId, "meeting", "recent"] as const;

/** @param ownerId 当前账号 ID。@returns 当前账号全部会议 key。 */
export const allMeetingQueryKey = (ownerId: string) =>
  ["account", ownerId, "meeting", "all"] as const;

/**
 * 分页拉取全部会议，返回按 _id 去重后的完整列表。
 * 用于会议管理页面，需要一次拿到所有会议数据。
 */
const getAllMeetingPages = async () => {
  const meetingsById = new Map<string, MeetingType>();
  const limit = 50;
  let offset = 0;

  while (true) {
    const response = await getMeetingList({ limit, offset });
    if (response.code === 0) {
      throw new Error(response.message || "Failed to load meetings");
    }

    const page = response.data;
    page.items.forEach((meeting) => meetingsById.set(meeting._id, meeting));
    if (!page.hasMore) return [...meetingsById.values()];
    if (page.nextOffset === null || page.nextOffset <= offset) {
      throw new Error("Invalid meeting pagination response");
    }
    offset = page.nextOffset;
  }
};

/** 近期会议列表查询 atom */
export const MeetingAtom = atomWithQuery(
  () => {
    const authSession = requireSession();
    return {
    queryKey: recentMeetingQueryKey(authSession.user.id),
    queryFn: async () => {
      const response = await getMeeting();
      return response.data || [];
    },
    };
  },
  () => queryClient
);

/** 全部会议列表查询 atom，分页聚合 */
export const AllMeetingAtom = atomWithQuery(
  () => {
    const authSession = requireSession();
    return {
    queryKey: allMeetingQueryKey(authSession.user.id),
    queryFn: getAllMeetingPages,
    };
  },
  () => queryClient
);

/** 创建会议 mutation，成功后刷新近期和全部会议列表 */
export const createMeetingAtom = atomWithMutation(() => ({
  mutationFn: (
    meeting: Pick<MeetingType, "title" | "startTime" | "duration">
  ) => {
    return createMeeting(meeting);
  },
  onMutate: () => ({ authSession: requireSession() }),
  onSuccess: (_response, _variables, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    queryClient.invalidateQueries({ queryKey: recentMeetingQueryKey(context.authSession.user.id) });
    queryClient.invalidateQueries({ queryKey: allMeetingQueryKey(context.authSession.user.id) });
  },
}));
