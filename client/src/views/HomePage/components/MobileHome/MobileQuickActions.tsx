import type { ReactElement } from "react";
import type { HomeController } from "../../hooks/useHomeController";
import HomeActionIcon from "../HomeActionIcon";

/**
 * @param props 当前可用的三项业务动作。
 * @returns 极窄屏也保留完整单行标签的垂直快捷区。
 */
export default function MobileQuickActions({
  actions,
}: Pick<HomeController, "actions">): ReactElement {
  return (
    <div
      role="group"
      aria-label="快捷操作"
      className="mt-3 grid grid-cols-3 gap-2 max-[361px]:gap-1.5"
    >
      {actions.map((action) => (
        <button
          key={action.kind}
          type="button"
          className="flex h-[62px] min-w-0 flex-col items-center justify-center gap-1 rounded-panel border border-border-button bg-surface text-[12.5px] font-medium leading-4 whitespace-nowrap shadow-[var(--shadow-card)] focus-visible:outline-2 focus-visible:outline-focus-border disabled:opacity-50 motion-safe:transition-transform motion-safe:active:scale-[var(--press-scale)] max-[360px]:h-[58px] max-[360px]:text-xs"
          disabled={action.disabled}
          aria-busy={action.busy || undefined}
          aria-haspopup={action.dialog ? "dialog" : undefined}
          onClick={action.onClick}
        >
          <HomeActionIcon kind={action.kind} busy={action.busy} tile="small" />
          {action.label}
        </button>
      ))}
    </div>
  );
}
