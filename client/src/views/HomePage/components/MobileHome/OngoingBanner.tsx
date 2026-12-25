import type { Meeting } from "@/api/meeting";
import { routes } from "@/utils/routes";
import { ChevronRight } from "lucide-react";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import OngoingBadge from "../OngoingBadge";

/**
 * @param props 最早开始且尚未结束的会议。
 * @returns 在新标签页打开会议室的单一整行链接。
 */
export default function OngoingBanner({ meeting }: { meeting: Meeting }): ReactElement {
  const title = meeting.title || "未命名会议";
  return (
    <Link
      to={routes.meeting(meeting._id)}
      state={{ mobileReturnTo: routes.home }}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`进行中的会议：${title}，进入会议（在新标签页打开）`}
      className="mt-3 flex min-h-11 items-center gap-2 rounded-panel border border-[var(--brand-border)] bg-[var(--brand-soft)] px-3 text-[13px] font-medium focus-visible:outline-2 focus-visible:outline-focus-border motion-safe:transition-transform motion-safe:active:scale-[var(--press-scale-row)]"
    >
      <OngoingBadge banner />
      <span className="flex-1 truncate" title={title}>
        {title}
      </span>
      <span className="flex shrink-0 items-center gap-0.5 text-[var(--button-primary-outline-text)]">
        进入
        <ChevronRight aria-hidden="true" className="size-3.5" />
      </span>
    </Link>
  );
}
