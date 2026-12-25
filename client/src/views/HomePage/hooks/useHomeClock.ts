import type { Meeting } from "@/api/meeting";
import { useEffect, useState } from "react";
import { HOME_AGENDA_WINDOW } from "../model/homeAgenda";

/**
 * 两端在整分钟、会议进入七天窗口、起止边界或回到前台时校准首页时间。
 * @param meetings 需要精确更新进行中状态的会议。
 * @returns 当前本地时间戳，单位为毫秒。
 */
export function useHomeClock(meetings?: Meeting[]): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let next = now + (60_000 - (now % 60_000));
    for (const meeting of meetings ?? []) {
      if (meeting.endedAt || !Number.isFinite(meeting.duration) || meeting.duration <= 0) continue;
      const start = Date.parse(meeting.startTime);
      const visibleFrom = start - HOME_AGENDA_WINDOW;
      const boundary =
        visibleFrom > now ? visibleFrom : start > now ? start : start + meeting.duration * 60_000;
      if (boundary > now) next = Math.min(next, boundary);
    }
    const refresh = (): void => setNow(Date.now());
    const timer = window.setTimeout(refresh, Math.max(0, next - Date.now()));
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [meetings, now]);
  return now;
}
