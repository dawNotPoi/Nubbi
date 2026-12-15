import type { VideoRoomUser } from "../../../../types";

/** 聊天草稿中识别出的 `@提及` 位置与关键词。 */
export type MentionMatch = {
  keyword: string;
  start: number;
  end: number;
};

/** 聊天候选列表中展示的参会者基本信息。 */
export type MentionUser = Pick<
  VideoRoomUser,
  "peerId" | "userId" | "name" | "image"
>;

/**
 * 合并当前用户与远端参会者列表并按身份去重，生成可提及成员名单。
 * @param currentUserName 当前登录用户名称。
 * @param currentUserAvatar 当前登录用户头像。
 * @param roomUsers 房间内其他在线成员。
 * @returns 去重后的可提及成员列表。
 */
export const getMentionUsers = (
  currentUserName: string,
  currentUserAvatar: string,
  roomUsers: VideoRoomUser[],
): MentionUser[] => {
  const mergedUsers: MentionUser[] = [
    {
      peerId: "local-user",
      userId: "local-user",
      name: currentUserName,
      image: currentUserAvatar,
    },
    ...roomUsers,
  ];
  const userMap = new Map<string, MentionUser>();
  mergedUsers.forEach((user) => {
    const key = user.userId || user.peerId || user.name;
    if (!userMap.has(key)) userMap.set(key, user);
  });
  return Array.from(userMap.values());
};

/**
 * 从光标前文本提取正在输入的 `@提及` 关键词及其替换区间。
 * @param draft 当前输入草稿。
 * @param cursorIndex 当前光标偏移量。
 * @returns 匹配信息；未处于提及输入状态时返回 null。
 */
export const getMentionMatch = (
  draft: string,
  cursorIndex: number,
): MentionMatch | null => {
  const beforeCursor = draft.slice(0, cursorIndex);
  const match = beforeCursor.match(/(^|\s)@([^\s@]*)$/);
  if (!match) return null;
  return {
    keyword: match[2] || "",
    start: beforeCursor.length - match[2].length - 1,
    end: beforeCursor.length,
  };
};

/**
 * 根据关键词过滤可提及成员列表。
 * @param users 全部可提及成员。
 * @param match 当前提取到的提及匹配信息。
 * @returns 过滤后的候选成员列表。
 */
export const getMentionSuggestions = (
  users: MentionUser[],
  match: MentionMatch | null,
): MentionUser[] => {
  if (!match) return [];
  const keyword = match.keyword.trim().toLowerCase();
  if (!keyword) return users;
  return users.filter((user) =>
    user.name.toLowerCase().includes(keyword),
  );
};

/**
 * 将服务端时间戳格式化为 24 小时制「时:分」字符串。
 * @param value ISO 时间字符串。
 * @returns 本地时间显示文本。
 */
export const formatCommentTime = (value: string): string =>
  new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));
