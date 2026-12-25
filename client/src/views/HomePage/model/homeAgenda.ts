import type { Meeting } from "@/api/meeting";

/** 从当前时刻起计算七天，不按自然日截断跨午夜的会议。 */
export const HOME_AGENDA_WINDOW = 7 * 24 * 60 * 60 * 1000;

/** 两端共用的可参会议程，时间以毫秒计。 */
export interface AgendaItem {
  meeting: Meeting;
  ongoing: boolean;
  start: number;
  end: number;
}

/**
 * 从本人主持的会议中筛出仍在进行或七天内开始的前四场。
 * @param meetings 当前账号主持的会议。
 * @param now 首页时钟的本地时间戳。
 * @returns 进行中优先、相同开始时间按会议标识排序的议程。
 */
export function selectHomeAgenda(meetings: Meeting[] | undefined, now: number): AgendaItem[] {
  const items: AgendaItem[] = [];
  for (const meeting of meetings ?? []) {
    if (meeting.endedAt || !Number.isFinite(meeting.duration) || meeting.duration <= 0) continue;
    const start = Date.parse(meeting.startTime);
    const end = start + meeting.duration * 60_000;
    if (!Number.isFinite(end) || end <= now || start > now + HOME_AGENDA_WINDOW) continue;
    items.push({ meeting, ongoing: start <= now, start, end });
  }
  return items
    .sort(
      (a, b) =>
        Number(b.ongoing) - Number(a.ongoing) ||
        a.start - b.start ||
        a.meeting._id.localeCompare(b.meeting._id),
    )
    .slice(0, 4);
}
