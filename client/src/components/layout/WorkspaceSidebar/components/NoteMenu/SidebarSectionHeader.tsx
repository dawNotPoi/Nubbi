import { Button } from "@/components/ui/button";
import { routes } from "@/utils/routes";
import clsx from "clsx";
import { ChevronRight, NotebookPen } from "lucide-react";
import type { ReactElement } from "react";
import { NavLink } from "react-router-dom";

type SidebarSectionHeaderProps = {
  treeId: string;
  open: boolean;
  onToggle: () => void;
  action: ReactElement;
};

/**
 * 导航和工具各自保留独立焦点，折叠目录或创建根笔记时不触发链接。
 * @param props 目录标识、展开状态、切换回调和新建按钮。
 * @returns 兼作笔记库入口和树头的导航行。
 */
export function SidebarSectionHeader({
  treeId,
  open,
  onToggle,
  action,
}: SidebarSectionHeaderProps): ReactElement {
  return (
    <div className="nubbi-sidebar-directory relative">
      <NavLink
        to={routes.noteLib}
        draggable={false}
        className="nubbi-sidebar-nav font-medium text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <NotebookPen aria-hidden="true" className="nubbi-note-file-icon" />
        <span className="nubbi-sidebar-label">笔记</span>
      </NavLink>
      <span className="absolute inset-y-0 left-2 flex w-[var(--icon-size-list)] items-center justify-center pointer-coarse:left-0 pointer-coarse:w-11">
        <Button
          pressable
          variant="ghost"
          size="icon-compact"
          className="nubbi-sidebar-tool nubbi-note-expand"
          aria-label={open ? "收起笔记目录" : "展开笔记目录"}
          aria-controls={treeId}
          aria-expanded={open}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onToggle();
          }}
        >
          <ChevronRight
            aria-hidden="true"
            className={clsx("transition-transform motion-reduce:transition-none", open && "rotate-90")}
          />
        </Button>
      </span>
      <div className="invisible absolute inset-y-0 right-2 flex items-center group-hover/notemenu:visible group-focus-within/notemenu:visible pointer-coarse:visible">
        {action}
      </div>
    </div>
  );
}
