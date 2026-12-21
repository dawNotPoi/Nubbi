import type { Meeting } from "@/api/meeting";
import { useEffect, useState } from "react";

/**
 * 在整分钟或回到前台时校准首页时间，手机议程另在会议起止时刷新。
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
      const boundary = start > now ? start : start + meeting.duration * 60_000;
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
