import clsx from "clsx";
import type { ReactElement } from "react";

/**
 * @param props 横幅已有底色，只展示状态点与文字。
 * @returns 进行中会议标记，减少动画时保留静态圆点。
 */
export default function OngoingBadge({ banner = false }: { banner?: boolean }): ReactElement {
  return (
    <span
      className={clsx(
        "inline-flex shrink-0 items-center gap-1.5 text-xs font-medium leading-[18px] text-[var(--status-active-text)]",
        !banner && "rounded-compact bg-[var(--status-active-bg)] px-1.5",
      )}
    >
      <span
        aria-hidden="true"
        className="size-1.5 rounded-full bg-current motion-safe:animate-pulse"
      />
      进行中
    </span>
  );
}
