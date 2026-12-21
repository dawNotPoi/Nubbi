import type { Meeting } from "@/api/meeting";
import { isMeetingEnded } from "@/components/meeting/access";
import { useMemo } from "react";
import { useHomeClock } from "../../../hooks/useHomeClock";

interface AgendaItem {
  meeting: Meeting;
  ongoing: boolean;
  start: number;
}

/**
 * 问候与排期使用同一个本地时钟。切回前台或到达开会、散会时间时更新首页。
 * @param meetings 当前账号主持的会议。
 * @returns 按进行中优先、组内开始时间升序排列的四场会议和分时问候。
 */
export function useHomeAgenda(meetings: Meeting[] | undefined): {
  greeting: string;
  agenda: AgendaItem[];
} {
  const now = useHomeClock(meetings);
  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? "早上好" : hour < 18 ? "下午好" : "晚上好";
  const agenda = useMemo(() => {
    const items: AgendaItem[] = [];
    for (const meeting of meetings ?? []) {
      const start = Date.parse(meeting.startTime);
      if (!Number.isFinite(start) || !Number.isFinite(meeting.duration) || meeting.duration <= 0) {
        continue;
      }
      if (isMeetingEnded(meeting, now)) continue;
      items.push({ meeting, ongoing: start <= now, start });
    }
    return items
      .sort((a, b) => Number(b.ongoing) - Number(a.ongoing) || a.start - b.start)
      .slice(0, 4);
  }, [meetings, now]);

  return { greeting, agenda };
}
