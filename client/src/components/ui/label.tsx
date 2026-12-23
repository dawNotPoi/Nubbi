import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * 使用原生标签关联表单控件，并保留连续点击时不选中文本的交互。
 * @param props 标签内容、关联控件和原生属性。
 * @param ref 标签元素引用。
 * @returns 使用统一样式的原生表单标签。
 */
const Label = React.forwardRef<HTMLLabelElement, React.ComponentPropsWithoutRef<"label">>(
  function Label({ className, onMouseDown, ...props }, ref) {
    return (
      <label
        {...props}
        ref={ref}
        className={cn(
          "text-[13px] font-semibold leading-none text-text-muted peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
          className,
        )}
        onMouseDown={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest("button, input, select, textarea")
          )
            return;
          onMouseDown?.(event);
          if (!event.defaultPrevented && event.detail > 1) event.preventDefault();
        }}
      />
    );
  },
);
Label.displayName = "Label";

export { Label };
