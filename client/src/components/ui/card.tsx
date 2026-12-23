import * as React from "react";
import { cn } from "@/lib/utils";

/** 卡片容器，内容区域由调用方按需组合。 */
const Card = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("rounded-panel border-none bg-surface p-10 shadow-soft", className)}
      {...props}
    />
  ),
);
Card.displayName = "Card";

/** 卡片头部，用于排列标题和描述。 */
const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("flex flex-col items-center gap-4 text-center", className)}
      {...props}
    />
  ),
);
CardHeader.displayName = "CardHeader";

/** 卡片的主标题，沿用头部排版。 */
const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h2
      ref={ref}
      className={cn("text-2xl font-bold tracking-[-0.3px] text-text-primary", className)}
      {...props}
    />
  ),
);
CardTitle.displayName = "CardTitle";

/** 卡片标题下的辅助说明。 */
const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p ref={ref} className={cn("mt-1.5 text-sm text-text-muted", className)} {...props} />
));
CardDescription.displayName = "CardDescription";

/** 卡片主要内容区域，提供统一的水平留白。 */
const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("flex flex-col gap-4", className)} {...props} />
  ),
);
CardContent.displayName = "CardContent";

/** 卡片底部的操作区域。 */
const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("flex items-center justify-center gap-1.5 pt-0", className)}
      {...props}
    />
  ),
);
CardFooter.displayName = "CardFooter";

export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter };
