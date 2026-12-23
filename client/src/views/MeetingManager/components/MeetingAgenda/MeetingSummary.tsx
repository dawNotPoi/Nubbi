import type { Meeting } from "@/api/meeting";
import type { ReactElement } from "react";
import { meetingStart, weekday } from "../../model/meetingAgenda";

/**
 * 在会议详情弹窗中展示会议排期，结束时刻跨日时带上日期。
 * @param props 当前选中的会议。
 * @returns 可换行的会议名称与本地时间摘要。
 */
export function MeetingSummary({ meeting }: { meeting: Meeting }): ReactElement {
  const start = meetingStart(meeting);
  const end = start.add(meeting.duration, "minute");
  return (
    <div className="meeting-entry-summary">
      <time
        className="meeting-date-stamp"
        dateTime={start.format("YYYY-MM-DD")}
        aria-label={start.format("YYYY年M月D日")}
      >
        <small>{start.format("M月")}</small>
        <b>{start.format("DD")}</b>
      </time>
      <div className="min-w-0">
        <h3>{meeting.title || "未命名会议"}</h3>
        <p>
          {start.year() !== new Date().getFullYear() && start.format("YYYY年 ")}
          {weekday(start)} · {start.format("HH:mm")} –{" "}
          {end.format(end.isSame(start, "day") ? "HH:mm" : "M月D日 HH:mm")}
        </p>
      </div>
    </div>
  );
}
