import { cn } from "@/lib/utils";
import type { ReactElement, ReactNode } from "react";
import { WorkspaceHeaderContext, type WorkspaceSecondaryVariant } from "./context";

/** 桌面工作区统一页头属性。 */
interface WorkspacePageHeaderProps {
  /** 模块页用 38px 中性图标，首页仅显示问候。 */
  icon?: ReactNode;
  /** 页面一级中文标题。 */
  title: string;
  /** 右侧操作区次级按钮的统一风格，默认 outline，可切换为 ghost。 */
  secondaryVariant?: WorkspaceSecondaryVariant;
  /** 右侧操作按钮组（次级动作 + 主蓝 CTA）。 */
  actions?: ReactNode;
  /** 页头外层附加类名。 */
  className?: string;
}

/**
 * 对齐桌面一级页标题基线，并向次级按钮传递外观。
 * @param props 图标、中文标题、次级按钮风格与操作节点。
 * @returns 统一高度与基线的页头区域。
 */
export default function WorkspacePageHeader({
  icon,
  title,
  secondaryVariant = "outline",
  actions,
  className,
}: WorkspacePageHeaderProps): ReactElement {
  return (
    <header className={cn("workspace-page__header", className)}>
      <div className="workspace-page__title-group">
        {icon && (
          <span className="workspace-page__icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <h1 className="workspace-page__title" title={title}>
          {title}
        </h1>
      </div>
      {actions ? (
        <WorkspaceHeaderContext.Provider value={secondaryVariant}>
          <div className="workspace-page__actions">{actions}</div>
        </WorkspaceHeaderContext.Provider>
      ) : null}
    </header>
  );
}
