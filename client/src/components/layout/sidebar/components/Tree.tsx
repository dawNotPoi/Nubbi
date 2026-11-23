import { Button } from "@/components/ui/button";
import clsx from "clsx";
import { ChevronRight, FilePlus2, FileText, FolderTree } from "lucide-react";
import { MouseEvent, ReactNode } from "react";
import { NavLink } from "react-router-dom";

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

type SidebarTreeStateProps = {
  type: "loading" | "error";
  depth?: number;
  rows?: number;
  message?: string;
  onRetry?: () => void;
};

type SidebarSectionHeaderProps = {
  title: ReactNode;
  open: boolean;
  onToggle: () => void;
  action?: ReactNode;
};

/** 缩进内容时保留展开、新建和删除三个按钮的空间。 */
const depthIndent = (depth: number) =>
  `clamp(0px, ${(depth + 1) * 12}px, calc(100% - var(--note-tools-space)))`;

/** 工具按钮独立处理点击，避免触发目录导航。 */
const stopActionEvent = (event: MouseEvent) => {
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
}: SidebarTreeItemProps) {
  const content = (
    <>
      <span className="nubbi-sidebar-label">{title}</span>
      {pathLabel ? (
        <span className="nubbi-sidebar-label text-xs leading-4 text-text-muted">
          {pathLabel}
        </span>
      ) : null}
    </>
  );

  return (
    <div
      className={clsx("nubbi-note-row nubbi-press-group", loading && "pointer-events-none opacity-70", className)}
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
            <ChevronRight aria-hidden="true" className={clsx("transition-transform motion-reduce:transition-none", expanded && "rotate-90")} />
          </Button>
        ) : null}
      </span>
      {to ? (
        <NavLink
          className="nubbi-note-link"
          data-press-target=""
          title={typeof title === "string" ? title : undefined}
          to={to}
        >
          {content}
        </NavLink>
      ) : (
        <button
          className="nubbi-note-link"
          data-press-target=""
          onClick={onSelect}
          type="button"
        >
          {content}
        </button>
      )}
      {action ? (
        <div
          className="nubbi-note-actions"
          onPointerDown={(event) => event.stopPropagation()}
        >
          {action}
        </div>
      ) : null}
    </div>
  );
}

/**
 * 呈现首篇笔记创建入口或父笔记下的空分支。
 * @param props 根目录的创建动作与提交状态，或空分支的深度。
 * @returns 可点击的创建行或静态分支说明。
 */
export function SidebarEmptyNotes(props: { onCreate: () => void; creating: boolean } | { depth: number }) {
  if ("onCreate" in props) {
    return (
      <Button
        pressable
        variant="ghost"
        className="nubbi-sidebar-nav mt-0.5 w-full justify-start text-text-muted"
        icon={<FilePlus2 aria-hidden="true" />}
        loading={props.creating}
        onClick={props.onCreate}
      >
        创建第一篇笔记
      </Button>
    );
  }
  return (
    <div className="nubbi-note-empty-row text-text-muted">
      <span
        aria-hidden="true"
        className="w-[var(--icon-size-list)] shrink-0"
        style={{ marginInlineStart: depthIndent(props.depth) }}
      />
      <span className="nubbi-sidebar-label">还没有子笔记哦</span>
    </div>
  );
}

/**
 * 在目录原位显示加载或可重试错误。
 * @param props 目录内容、状态与交互回调。
 * @returns 目录对应的界面元素。
 */
export function SidebarTreeState({
  type,
  depth = 0,
  rows = 3,
  message,
  onRetry,
}: SidebarTreeStateProps) {
  if (type === "loading") {
    return (
      <div className="space-y-1 py-1" aria-label="正在加载笔记">
        {Array.from({ length: rows }).map((_, index) => (
          <div
            className="flex min-h-9 items-center gap-2.5 px-2 py-1 pointer-coarse:min-h-[52px] pointer-coarse:gap-3"
            key={index}
          >
            <div
              className="size-[var(--icon-size-list)] shrink-0 animate-pulse rounded-compact bg-skeleton"
              style={{ marginInlineStart: depthIndent(depth) }}
            />
            <div
              className={clsx(
                "h-3 animate-pulse rounded-compact bg-skeleton",
                index % 3 === 0 && "w-28",
                index % 3 === 1 && "w-20",
                index % 3 === 2 && "w-24",
              )}
            />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      className="py-1 pr-2 text-xs leading-5 text-text-muted"
      style={{ paddingInlineStart: `calc(18px + var(--icon-size-list) + ${depthIndent(depth)})` }}
    >
      <span>{message ?? "加载失败"}</span>
      {onRetry ? (
        <Button pressable variant="ghost" size="xs"
          className="ml-1 nubbi-sidebar-tool"
          onClick={onRetry}
          type="button"
        >
          重试
        </Button>
      ) : null}
    </div>
  );
}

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
}: SidebarSectionHeaderProps) {
  return (
    <div className="nubbi-sidebar-directory group/directory relative">
      <button
        aria-expanded={open}
        className="nubbi-pressable nubbi-sidebar-nav nubbi-sidebar-section-toggle w-full text-left font-normal text-text-primary"
        onClick={onToggle}
        type="button"
      >
        <FolderTree aria-hidden="true" />
        <span className="flex min-w-0 items-center gap-1">
          <span className="nubbi-sidebar-label">{title}</span>
          <ChevronRight
            aria-hidden="true"
            className={clsx("invisible size-[var(--icon-size-list)] shrink-0 text-[var(--sidebar-icon)] transition-transform group-hover/directory:visible motion-reduce:transition-none", open && "rotate-90")}
          />
        </span>
      </button>
      {action && (
        <div className="invisible absolute inset-y-1 right-2 flex items-center group-hover/directory:visible pointer-coarse:visible">
          {action}
        </div>
      )}
    </div>
  );
}
