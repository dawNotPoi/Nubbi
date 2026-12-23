import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import type { ComponentProps, ReactElement } from "react";
import { cn } from "@/lib/utils";
import "./tabs.css";
/** 页签受控状态容器。 */
export const Tabs = BaseTabs.Root;
/**
 * @param props 页签列表内容与样式，underline 为带滑动指示线的标签栏。
 * @returns 支持键盘导航的页签列表。
 */
export function TabsList({
  variant,
  className,
  children,
  ...props
}: ComponentProps<typeof BaseTabs.List> & { variant?: "default" | "underline" }): ReactElement {
  const underline = variant === "underline";
  const base = underline
    ? "nubbi-underline-tabs"
    : "flex gap-1 overflow-x-auto border-b border-border-row";
  return (
    <BaseTabs.List
      {...props}
      className={(state) =>
        cn(base, typeof className === "function" ? className(state) : className)
      }
    >
      {children}
      {underline && <BaseTabs.Indicator className="nubbi-tab-indicator" />}
    </BaseTabs.List>
  );
}
/**
 * @param props 页签值及名称。
 * @returns 可键盘操作的页签按钮。
 */
export function TabsTrigger({
  className,
  ...props
}: ComponentProps<typeof BaseTabs.Tab>): ReactElement {
  return (
    <BaseTabs.Tab
      {...props}
      className={cn(
        "min-h-10 shrink-0 border-b-2 border-transparent px-3 text-sm text-text-muted outline-none tool-feedback data-active:border-primary data-active:text-text-primary focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring max-md:min-h-11",
        typeof className === "string" ? className : undefined,
      )}
    />
  );
}
/**
 * @param props 页签值与内容。
 * @returns 有可访问关联的内容面板。
 */
export function TabsContent({
  className,
  ...props
}: ComponentProps<typeof BaseTabs.Panel>): ReactElement {
  return (
    <BaseTabs.Panel
      {...props}
      className={cn(
        "py-3 outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
        typeof className === "string" ? className : undefined,
      )}
    />
  );
}
