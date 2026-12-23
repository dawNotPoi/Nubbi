import { Button } from "@/components/ui/button";
import clsx from "clsx";
import { ChevronRight, FileText } from "lucide-react";
import { type MouseEvent, type ReactElement, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { depthIndent } from "./treeIndent";

type SidebarTreeItemProps = {
  title: ReactNode;
  depth?: number;
  active?: boolean;
  expanded?: boolean;
  loading?: boolean;
  action?: ReactNode;
  to?: string;
  onToggle?: () => void;
  onSelect?: () => void;
  pathLabel?: ReactNode;
  className?: string;
};

/** 工具按钮独立处理点击，避免触发目录导航。 */
const stopActionEvent = (event: MouseEvent): void => {
  event.preventDefault();
  event.stopPropagation();
};

/**
 * 渲染统一行高的笔记目录项和独立工具。
 * @param props 目录内容、状态与交互回调。
 * @returns 目录对应的界面元素。
 */
export function SidebarTreeItem({
  title,
  depth = 0,
  active = false,
  expanded = false,
  loading = false,
  action,
  to,
  onToggle,
  onSelect,
  pathLabel,
  className,
}: SidebarTreeItemProps): ReactElement {
  const content = (
    <>
      <span className="nubbi-sidebar-label">{title}</span>
      {pathLabel ? (
        <span className="nubbi-sidebar-label text-xs leading-4 text-text-muted">{pathLabel}</span>
      ) : null}
    </>
  );

  return (
    <div
      className={clsx("nubbi-note-row", loading && "pointer-events-none opacity-70", className)}
      data-active={active || undefined}
    >
      <span
        className="nubbi-note-toggle-slot relative flex w-[var(--icon-size-list)] shrink-0 items-center justify-center"
        style={{ marginInlineStart: depthIndent(depth) }}
      >
        <FileText aria-hidden="true" className={onToggle ? "nubbi-note-file-icon" : undefined} />
        {onToggle ? (
          <Button
            pressable
            variant="ghost"
            size="icon-compact"
            aria-expanded={expanded}
            aria-label={`${expanded ? "收起笔记" : "展开笔记"}：${typeof title === "string" ? title : ""}`}
            className="nubbi-sidebar-tool nubbi-note-expand"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              stopActionEvent(event);
              onToggle();
            }}
            type="button"
          >
            <ChevronRight
              aria-hidden="true"
              className={clsx(
                "transition-transform motion-reduce:transition-none",
                expanded && "rotate-90",
              )}
            />
          </Button>
        ) : null}
      </span>
      {to ? (
        <NavLink
          className="nubbi-note-link"
          draggable={false}
          title={typeof title === "string" ? title : undefined}
          to={to}
        >
          {content}
        </NavLink>
      ) : (
        <button
          className="nubbi-note-link"
          onClick={onSelect}
          title={typeof title === "string" ? title : undefined}
          type="button"
        >
          {content}
        </button>
      )}
      {action ? (
        <div className="nubbi-note-actions" onPointerDown={(event) => event.stopPropagation()}>
          {action}
        </div>
      ) : null}
    </div>
  );
}
