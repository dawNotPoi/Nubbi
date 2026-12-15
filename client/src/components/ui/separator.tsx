import * as React from "react";
import { Separator as BaseSeparator } from "@base-ui/react/separator";
import { cn } from "@/lib/utils";

type SeparatorProps = Omit<React.ComponentPropsWithoutRef<typeof BaseSeparator>, "className"> & {
  className?: string;
  decorative?: boolean;
};

/**
 * 复用 Base UI 分隔线，保留装饰性分隔线不进入无障碍结构的契约。
 * @param props 分隔方向、装饰性标记和元素属性。
 * @param ref 分隔线元素引用。
 * @returns 使用统一边框颜色的分隔线。
 */
const Separator = React.forwardRef<HTMLDivElement, SeparatorProps>(
  function Separator({ className, orientation = "horizontal", decorative = true, ...props }, ref) {
    return (
      <BaseSeparator
        ref={ref}
        orientation={orientation}
        role={decorative ? "none" : "separator"}
        aria-orientation={decorative ? undefined : orientation}
        className={cn(
          "shrink-0 bg-border-row",
          orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
          className,
        )}
        {...props}
      />
    );
  },
);
Separator.displayName = "Separator";

export { Separator };
