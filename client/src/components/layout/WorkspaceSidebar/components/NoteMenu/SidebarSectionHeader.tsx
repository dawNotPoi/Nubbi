import clsx from "clsx";
import { ChevronRight, FolderTree } from "lucide-react";
import type { ReactElement, ReactNode } from "react";

type SidebarSectionHeaderProps = {
  title: ReactNode;
  open: boolean;
  onToggle: () => void;
  action?: ReactNode;
};

/**
 * 在主导航内显示可展开的目录行及独立的新建操作。
 * @param props 目录内容、状态与交互回调。
 * @returns 目录对应的界面元素。
 */
export function SidebarSectionHeader({
  title,
  open,
  onToggle,
  action,
}: SidebarSectionHeaderProps): ReactElement {
  return (
    <div className="nubbi-sidebar-directory group/directory relative">
      <button
        aria-expanded={open}
        className="nubbi-sidebar-nav nubbi-sidebar-section-toggle w-full text-left font-medium text-text-subtle hover:text-text-primary"
        onClick={onToggle}
        type="button"
      >
        <FolderTree aria-hidden="true" />
        <span className="flex min-w-0 items-center gap-1">
          <span className="nubbi-sidebar-label">{title}</span>
          <ChevronRight
            aria-hidden="true"
            className={clsx(
              "invisible size-[var(--icon-size-list)] shrink-0 text-text-subtle transition-transform group-hover/directory:visible group-focus-within/directory:visible motion-reduce:transition-none",
              open && "rotate-90",
            )}
          />
        </span>
      </button>
      {action && (
        <div className="invisible absolute inset-y-1 right-2 flex items-center group-hover/directory:visible group-focus-within/directory:visible pointer-coarse:visible">
          {action}
        </div>
      )}
    </div>
  );
}
