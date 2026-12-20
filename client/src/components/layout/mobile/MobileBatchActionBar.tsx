import type { ReactElement, ReactNode } from "react";

/**
 * 放在纵向列表末尾，短列表靠底，长列表滚动到末尾时为操作和安全区留出实际高度。
 * @param props 页面提供的操作项或完整操作组。
 * @returns 保持在可视区底部的批量操作栏。
 */
export default function MobileBatchActionBar({ children }: { children: ReactNode }): ReactElement {
  return (
    <div
      role="group"
      aria-label="批量操作"
      className="sticky bottom-0 z-[var(--z-mobile-batch)] mt-auto shrink-0 border-t border-border-row bg-surface px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-2"
    >
      <div className="mx-auto grid max-w-sm auto-cols-fr grid-flow-col gap-2">{children}</div>
    </div>
  );
}
