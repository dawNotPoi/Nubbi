import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import type { ComponentPropsWithRef, ReactElement } from "react";

/** 允许 Base UI 触发器注入事件、可访问属性和焦点引用，图标几何由按钮统一管理。 */
interface MobileHeaderActionButtonProps
  extends Omit<ComponentPropsWithRef<"button">, "aria-label" | "children" | "className"> {
  label: string;
  icon: LucideIcon;
  tone?: "default" | "primary" | "soft";
  badge?: number;
}

/**
 * 在 44px 热区内居中显示 20px 图标，角标不参与布局。
 * @param props 操作名称、图标、强调级别、可选计数与点击动作。
 * @returns 支持键盘聚焦与触控反馈的页头按钮。
 */
export default function MobileHeaderActionButton({
  label,
  icon: Icon,
  tone = "default",
  badge = 0,
  ...buttonProps
}: MobileHeaderActionButtonProps): ReactElement {
  return (
    <Button
      {...buttonProps}
      aria-label={badge > 0 ? `${label}（${badge}）` : label}
      className={cn(
        "relative size-11 shrink-0 bg-transparent focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring [&_svg]:size-5",
        tone === "default" && "text-text-muted hover:text-text-primary",
      )}
      pressable
      size="icon"
      variant="ghost"
    >
      <span
        className={cn(
          "grid size-8 place-items-center rounded-control",
          tone === "primary" && "bg-brand text-primary-foreground",
          tone === "soft" && "bg-bg-hover text-text-primary",
        )}
      >
        <Icon aria-hidden="true" />
      </span>
      {badge > 0 ? (
        <span
          aria-hidden="true"
          className="absolute right-1 top-1 min-w-4 rounded-full bg-brand px-1 text-center text-[9px] font-semibold leading-4 text-primary-foreground"
        >
          {badge}
        </span>
      ) : null}
    </Button>
  );
}
