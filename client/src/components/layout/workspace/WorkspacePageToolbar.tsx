import { cn } from "@/lib/utils";
import type { ReactElement, ReactNode } from "react";

/** 桌面工作区统一工具栏属性。 */
interface WorkspacePageToolbarProps {
  /** 左侧主上下文区（搜索框、目录面包屑或范围 Tabs）。 */
  left?: ReactNode;
  /** 右侧筛选与轻量工具区。 */
  right?: ReactNode;
  /** 附加类名。 */
  className?: string;
}

/**
 * 渲染统一最小高度与底部分割线的工作区工具栏。
 * @param props 左右插槽与附加类名。
 * @returns 对齐节奏的工具栏容器。
 */
export default function WorkspacePageToolbar({
  left,
  right,
  className,
}: WorkspacePageToolbarProps): ReactElement {
  return (
    <div className={cn("workspace-page__toolbar", className)}>
      <div className="workspace-page__toolbar-left">{left}</div>
      {right ? <div className="workspace-page__toolbar-right">{right}</div> : null}
    </div>
  );
}
