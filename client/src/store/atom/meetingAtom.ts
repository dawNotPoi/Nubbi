import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { createMeeting, getHostedMeetings, getAllMeetings } from "@/api/meeting";
import { queryClient } from "@/utils/queryClient";

import { atomWithMutation, atomWithQuery } from "jotai-tanstack-query";

/**
 * @param ownerId 当前账号 ID。
 * @returns 当前账号近期会议 key。
 */
export const recentMeetingQueryKey = (
  ownerId: string,
): readonly ["account", string, "meeting", "recent"] =>
  ["account", ownerId, "meeting", "recent"] as const;

/**
 * @param ownerId 当前账号 ID。
 * @returns 当前账号全部会议 key。
 */
export const allMeetingQueryKey = (
  ownerId: string,
): readonly ["account", string, "meeting", "all"] =>
  ["account", ownerId, "meeting", "all"] as const;

/** 首页近期会议从本人主持的会议中筛选。 */
export const recentMeetingsAtom = atomWithQuery(
  () => {
    const authSession = requireSession();
    return {
      queryKey: recentMeetingQueryKey(authSession.user.id),
      queryFn: getHostedMeetings,
    };
  },
  () => queryClient,
);

/** 全部会议列表查询 atom，分页聚合 */
export const allMeetingsAtom = atomWithQuery(
  () => {
    const authSession = requireSession();
    return {
      queryKey: allMeetingQueryKey(authSession.user.id),
      queryFn: getAllMeetings,
    };
  },
  () => queryClient,
);

/** 创建会议 mutation，成功后刷新近期和全部会议列表 */
export const createMeetingAtom = atomWithMutation(() => ({
  mutationFn: createMeeting,
  onMutate: () => ({ authSession: requireSession() }),
  onSuccess: (_response, _variables, context) => {
    if (!context || !isCurrentSession(context.authSession)) return;
    queryClient.invalidateQueries({ queryKey: recentMeetingQueryKey(context.authSession.user.id) });
    queryClient.invalidateQueries({ queryKey: allMeetingQueryKey(context.authSession.user.id) });
  },
}));
