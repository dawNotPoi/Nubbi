import { Switch as BaseSwitch } from "@base-ui/react/switch";
import type { ComponentProps, ReactElement } from "react";
import { cn } from "@/lib/utils";
/**
 * 提供共享开关的选中、悬浮、按压、键盘与焦点状态。
 * @param props Base UI 开关属性。
 * @returns 可访问的布尔开关。
 */
export function Switch({
  className,
  ...props
}: ComponentProps<typeof BaseSwitch.Root>): ReactElement {
  return (
    <BaseSwitch.Root
      {...props}
      className={cn(
        "group/switch inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full bg-border-strong p-0.5 outline-none transition-[background-color,box-shadow,scale] duration-150 hover:bg-text-placeholder data-checked:bg-primary data-checked:hover:bg-[var(--primary-hover)] focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-wait motion-safe:active:scale-[0.96] motion-reduce:transition-none",
        typeof className === "string" ? className : undefined,
      )}
    >
      <BaseSwitch.Thumb className="size-5 rounded-full bg-surface shadow-sm transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] data-checked:translate-x-4 motion-reduce:transition-none" />
    </BaseSwitch.Root>
  );
}
