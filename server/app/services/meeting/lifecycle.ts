import meeting from "@/models/meeting";
import { isMeetingRoomActiveInMemory } from "./room-events";

/** 会议生命周期相关的可读字段类型。 */
type MeetingLifecycleItem = {
  _id?: unknown;
  startTime?: string | number | Date | null;
  createdAt?: string | number | Date | null;
  duration?: number | null;
  endedAt?: string | number | Date | null;
  toObject?: () => Record<string, unknown>;
};

/**
 * 计算会议预定结束时间戳（开始时间 + 时长），无效时返回 null。
 * @param item 会议记录。
 * @returns 毫秒级预定结束时间戳，缺失有效排期时返回 null。
 */
export const getMeetingEndTimestamp = (
  item: MeetingLifecycleItem,
): number | null => {
  const startTime = item.startTime || item.createdAt;
  if (!startTime || !item.duration) return null;

  const start = new Date(startTime).getTime();
  if (Number.isNaN(start)) return null;
  return start + item.duration * 60 * 1000;
};

/**
 * 判断会议是否应被自动结束：房间内仍有在线成员或处于超时空房宽限期时绝不自动结束。
 * @param item 会议记录。
 * @returns 是否已过预定时间且无活跃成员保护。
 */
const isMeetingExpired = (item: MeetingLifecycleItem): boolean => {
  if (item.endedAt) return false;
  if (item._id && isMeetingRoomActiveInMemory(String(item._id))) return false;
  const endTimestamp = getMeetingEndTimestamp(item);
  return endTimestamp !== null && Date.now() >= endTimestamp;
};

const toLifecycleItem = (item: unknown): MeetingLifecycleItem =>
  item as MeetingLifecycleItem;

const toPlainObject = (item: MeetingLifecycleItem) =>
  typeof item.toObject === "function" ? item.toObject() : { ...item };

/**
 * 批量自动结束已超时且无人在线的会议并返回更新后的列表。
 * @param items 会议列表。
 * @returns 同步完自动结束状态的会议列表。
 */
export const autoEndExpiredMeetings = async <T>(items: T[]): Promise<T[]> => {
  const meetings = items.map(toLifecycleItem);
  const now = new Date();
  const expiredIds = new Set(
    meetings.filter(isMeetingExpired).map((item) => String(item._id)),
  );

  if (expiredIds.size > 0) {
    await meeting.updateMany(
      { _id: { $in: [...expiredIds] }, endedAt: null },
      { $set: { endedAt: now } },
    );
  }

  return meetings.map((item) => {
    if (!expiredIds.has(String(item._id))) return item as T;
    const plain = toPlainObject(item);
    return { ...plain, endedAt: plain.endedAt || now } as T;
  });
};

/**
 * 自动结束单个已超时且无人在线的会议并返回更新后的对象。
 * @param value 会议文档。
 * @returns 同步完自动结束状态的会议对象。
 */
export const autoEndExpiredMeeting = async <T>(value: T): Promise<T> => {
  if (!value) return value;
  const item = toLifecycleItem(value);
  if (!isMeetingExpired(item)) return value;

  const now = new Date();
  await meeting.updateOne(
    { _id: item._id, endedAt: null },
    { $set: { endedAt: now } },
  );
  const plain = toPlainObject(item);
  return { ...plain, endedAt: plain.endedAt || now } as T;
};

/**
 * 超时空房宽限期满后将仍未结束的会议落库标记为已结束。
 * @param meetingId 会议 ID。
 * @returns 是否成功将会议由进行中置为已结束。
 */
export const endOvertimeEmptyMeeting = async (
  meetingId: string,
): Promise<boolean> => {
  const updated = await meeting.findOneAndUpdate(
    { _id: meetingId, endedAt: null },
    { $set: { endedAt: new Date() } },
  );
  return Boolean(updated);
};
