import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import type { ReactElement, ReactNode } from "react";

type MobileListStateProps =
  | { status: "loading"; message: string; rows?: number }
  | { status: "error"; message: string; onRetry: () => void }
  | {
      status: "empty";
      message: string;
      icon?: LucideIcon;
      action?: ReactNode;
    };

/**
 * 骨架与正常列表行等高。错误态必须能重试，空态仅展示页面提供的真实操作。
 * @param props 列表状态、提示文字和该状态支持的操作。
 * @returns 手机列表的加载反馈、错误提示或空态。
 */
export default function MobileListState(props: MobileListStateProps): ReactElement {
  if (props.status === "loading") {
    return (
      <div role="status" className="space-y-1 py-2 motion-safe:animate-pulse">
        <span className="sr-only">{props.message}</span>
        {Array.from({ length: props.rows ?? 6 }, (_, index) => (
          <div
            key={index}
            aria-hidden="true"
            className="flex min-h-[68px] items-center gap-3 border-b border-border-row px-2"
          >
            <div className="size-9 rounded-control bg-skeleton" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/2 rounded-compact bg-skeleton" />
              <div className="h-3 w-1/3 rounded-compact bg-skeleton" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  const Icon = props.status === "empty" ? props.icon : undefined;
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-3 text-center text-sm text-text-muted",
        props.status === "empty" && !Icon ? "min-h-[240px] py-12" : "min-h-[260px]",
      )}
    >
      {Icon ? (
        <span className="grid size-12 place-items-center rounded-[12px] border border-border-row bg-surface-subtle text-text-subtle">
          <Icon aria-hidden="true" className="size-6 stroke-[1.6]" />
        </span>
      ) : null}
      <p
        role={props.status === "error" ? "alert" : "status"}
        className={cn(
          "max-w-full break-words",
          props.status === "empty" && "text-[14.5px] font-medium text-text-primary",
        )}
      >
        {props.message}
      </p>
      {props.status === "error" ? (
        <Button className="h-11" variant="outline" onClick={props.onRetry}>
          重试
        </Button>
      ) : (
        props.action
      )}
    </div>
  );
}
