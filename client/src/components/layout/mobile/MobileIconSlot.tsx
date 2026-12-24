import clsx from "clsx";
import type { ReactElement } from "react";

/**
 * 手机列表与抽屉用图形区分对象，只有明确的危险操作使用红色。
 * @param props 装饰性图标及其操作语义，名称由所在行提供。
 * @returns 与文字分离的固定尺寸图标槽。
 */
export default function MobileIconSlot({
  children,
  danger = false,
}: {
  children: ReactElement;
  danger?: boolean;
}): ReactElement {
  return (
    <span
      aria-hidden="true"
      className={clsx(
        "grid size-8 shrink-0 place-items-center rounded-control [&>svg]:size-[17px]",
        danger
          ? "bg-[var(--danger-bg)] text-[var(--danger-text)]"
          : "border border-border-row bg-surface-subtle text-text-muted",
      )}
    >
      {children}
    </span>
  );
}
