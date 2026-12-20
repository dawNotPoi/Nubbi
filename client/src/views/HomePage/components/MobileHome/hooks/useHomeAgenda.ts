import type { Meeting } from "@/api/meeting";
import { isMeetingEnded } from "@/components/meeting/access";
import { useEffect, useMemo, useState } from "react";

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
  const [now, setNow] = useState(Date.now);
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

  useEffect(() => {
    // 最晚在下一分钟刷新相对编辑时间，会议开始与结束不必等到整分。
    let next = now + (60_000 - (now % 60_000));
    for (const { meeting, start, ongoing } of agenda) {
      next = Math.min(next, ongoing ? start + meeting.duration * 60_000 : start);
    }
    /**
     * 按实际时间校准，避免浏览器后台暂停定时器后仍显示过期会议。
     * @returns 无返回值。
     */
    const refresh = (): void => setNow(Date.now());
    const timer = window.setTimeout(refresh, Math.max(0, next - Date.now()));
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [agenda, now]);

  return { greeting, agenda };
}
