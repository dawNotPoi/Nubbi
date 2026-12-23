import clsx from "clsx";
import type { ReactElement, ReactNode } from "react";

interface HomeSectionStatusProps {
  children: ReactNode;
  className?: string;
}

/**
 * 首页分区共用轻量状态条，桌面加载会议或首次加载失败时保持与空态同高。
 * @param props 分区提示、可选样式覆写及当前状态所需的骨架或重试操作。
 * @returns 带状态播报的无边框信息条。
 */
export default function HomeSectionStatus({
  children,
  className,
}: HomeSectionStatusProps): ReactElement {
  return (
    <div
      role="status"
      className={clsx(
        "flex min-h-32 items-center justify-center gap-3 rounded-panel bg-surface-subtle px-4 text-center text-sm text-text-muted md:min-h-[180px]",
        className,
      )}
    >
      {children}
    </div>
  );
}
