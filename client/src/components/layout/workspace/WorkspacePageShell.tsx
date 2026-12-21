import { Header } from "@/components/layout/Header";
import { cn } from "@/lib/utils";
import type { ReactElement, ReactNode } from "react";
import "./style.css";

/** 桌面工作区一级路由壳层属性。 */
interface WorkspacePageShellProps {
  /** 模块页显示当前路由名称，首页只保留侧栏展开入口。 */
  breadcrumbLabel?: string;
  /** 外层容器附加类名。 */
  className?: string;
  /** 内容主区附加类名。 */
  contentClassName?: string;
  /** 需要挂载在路由顶层的轻量反馈节点（如 contextHolder）。 */
  topSlot?: ReactNode;
  /** 页面主体内容。 */
  children: ReactNode;
}

/**
 * 桌面一级路由复用顶栏和内容边距，主区域语义由外层工作区提供。
 * @param props 路由面包屑文案、附加类名与主体内容。
 * @returns 对齐基线的桌面工作区壳层。
 */
export default function WorkspacePageShell({
  breadcrumbLabel,
  className,
  contentClassName,
  topSlot,
  children,
}: WorkspacePageShellProps): ReactElement {
  return (
    <div className={cn("workspace-page", className)}>
      {topSlot}
      <Header>
        {breadcrumbLabel && (
          <nav
            aria-label="面包屑"
            className="flex items-center gap-2 px-2 text-[13px] text-text-muted"
          >
            <span>工作区</span>
            <span aria-hidden="true">/</span>
            <span aria-current="page" className="text-text-primary">
              {breadcrumbLabel}
            </span>
          </nav>
        )}
      </Header>
      <div className={cn("workspace-page__content", contentClassName)}>{children}</div>
    </div>
  );
}
