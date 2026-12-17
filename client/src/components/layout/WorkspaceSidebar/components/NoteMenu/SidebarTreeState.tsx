import { Button } from "@/components/ui/button";
import clsx from "clsx";
import { FilePlus2 } from "lucide-react";
import type { ReactElement } from "react";
import { depthIndent } from "./treeIndent";

type SidebarTreeStateProps = {
  type: "loading" | "error";
  depth?: number;
  rows?: number;
  message?: string;
  onRetry?: () => void;
};

/**
 * 呈现首篇笔记创建入口或父笔记下的空分支。
 * @param props 根目录的创建动作与提交状态，或空分支的深度。
 * @returns 可点击的创建行或静态分支说明。
 */
export function SidebarEmptyNotes(
  props: { onCreate: () => void; creating: boolean } | { depth: number },
): ReactElement {
  if ("onCreate" in props) {
    return (
      <Button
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
    <div className="nubbi-note-empty-row text-text-subtle">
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
}: SidebarTreeStateProps): ReactElement {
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
        <Button
          variant="ghost"
          size="xs"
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
