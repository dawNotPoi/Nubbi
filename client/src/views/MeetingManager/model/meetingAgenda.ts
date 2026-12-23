import type { Meeting } from "@/api/meeting";
import { isMeetingEnded } from "@/components/meeting/access";
import dayjs from "dayjs";

interface GroupedAgenda {
  groups: [string, Meeting[]][];
  dayNotes: Map<string, string>;
}

/** 工具栏的三种会议状态。 */
export const STATUS_LABELS = { upcoming: "待举行", all: "全部状态", ended: "已结束" } as const;
/** 议程筛选的状态。 */
export type AgendaStatus = keyof typeof STATUS_LABELS;
/** 需要议程页调度的浮层操作，入会由原生链接处理。 */
export type AgendaAction = "detail" | "invite" | "comments" | "delete";
/** 会议行操作回调。 */
export type MeetingActionHandler = (action: AgendaAction, meeting: Meeting) => void;

/**
 * @param meeting 公开会议信息。
 * @returns 本地开始时间，兼容旧记录。
 */
export function meetingStart(meeting: Meeting): dayjs.Dayjs {
  return dayjs(meeting.startTime ?? meeting.createdAt);
}

/**
 * @param date 本地日期。
 * @returns 中文星期名称。
 */
export function weekday(date: dayjs.Dayjs): string {
  return "星期" + "日一二三四五六"[date.day()];
}

/**
 * @param items 完整分页结果。
 * @param userId 当前账号。
 * @param scope 范围。
 * @param status 状态。
 * @param now 当前时间。
 * @returns 分组议程及同口径的日历标记。
 */
export function groupAgenda(
  items: Meeting[],
  userId: string | undefined,
  scope: "all" | "mine",
  status: AgendaStatus,
  now: number,
): GroupedAgenda {
  const grouped = new Map<string, Meeting[]>();
  const dayNotes = new Map<string, string>();
  const today = dayjs(now).format("YYYY-MM-DD");
  for (const meeting of items) {
    if (scope === "mine" && meeting.hostId !== userId) continue;
    const ended = isMeetingEnded(meeting, now);
    if ((status === "ended" && !ended) || (status === "upcoming" && ended)) continue;
    const date = meetingStart(meeting).format("YYYY-MM-DD");
    const list = grouped.get(date);
    if (list) list.push(meeting);
    else grouped.set(date, [meeting]);
  }
  const groups = [...grouped].sort(([a], [b]) => {
    if (a < today && b < today) return b.localeCompare(a);
    return Number(a < today) - Number(b < today) || a.localeCompare(b);
  });
  for (const [date, meetings] of groups) {
    meetings.sort(
      (a, b) => meetingStart(a).valueOf() - meetingStart(b).valueOf() || a._id.localeCompare(b._id),
    );
    dayNotes.set(date, meetings.length + " 场会议");
  }
  return { groups, dayNotes };
}
