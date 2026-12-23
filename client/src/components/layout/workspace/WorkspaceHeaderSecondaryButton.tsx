import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ReactElement, ReactNode } from "react";
import { useWorkspaceSecondaryVariant, type WorkspaceSecondaryVariant } from "./context";

/** 工作区页头次级操作按钮属性。 */
interface WorkspaceHeaderSecondaryButtonProps {
  /** 按钮图标。 */
  icon?: ReactNode;
  /** 显式覆写 outline / ghost，未传则继承 WorkspacePageHeader 的配置。 */
  variant?: WorkspaceSecondaryVariant;
  /** 加载中状态。 */
  loading?: boolean;
  /** 禁用状态。 */
  disabled?: boolean;
  /** 点击回调。 */
  onClick?: () => void;
  /** 按钮文案。 */
  children: ReactNode;
  /** 附加类名。 */
  className?: string;
  /** 无障碍标签。 */
  ariaLabel?: string;
}

/**
 * 封装页头次级操作按钮，默认响应 WorkspacePageHeader 的 outline / ghost 配置。
 * @param props 图标、文案、变体覆写与交互状态。
 * @returns 与主按钮等高对齐的次级操作按钮。
 */
export default function WorkspaceHeaderSecondaryButton({
  icon,
  variant,
  loading,
  disabled,
  onClick,
  children,
  className,
  ariaLabel,
}: WorkspaceHeaderSecondaryButtonProps): ReactElement {
  const resolvedVariant = useWorkspaceSecondaryVariant(variant);
  return (
    <Button
      aria-label={ariaLabel}
      className={cn("h-9 rounded-control px-3.5 font-medium", className)}
      disabled={disabled}
      icon={icon}
      loading={loading}
      onClick={onClick}
      size="lg"
      variant={resolvedVariant}
    >
      {children}
    </Button>
  );
}
