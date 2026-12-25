import { Button } from "@/components/ui/button";
import clsx from "clsx";
import { CircleAlert, type LucideIcon } from "lucide-react";
import type { ReactElement } from "react";
import type { HomeSectionState } from "../hooks/useHomeController";

interface HomeEmptyTileProps extends Pick<HomeSectionState<unknown>, "retry" | "retrying"> {
  icon: LucideIcon;
  title: string;
  emptyText: string;
  description?: string;
  className?: string;
  centered?: boolean;
}

/**
 * 空分区和首次失败共用相同高度，错误时保留就地重试。
 * @param props 对象图标、分区与提示文案、可选扩展类名与居中策略、失败时可用的重试动作。
 * @returns 双端紧凑的空态或读屏可感知的错误提示。
 */
export default function HomeEmptyTile({
  icon,
  title,
  emptyText,
  description,
  className,
  centered = false,
  retry,
  retrying,
}: HomeEmptyTileProps): ReactElement {
  const Icon = retry ? CircleAlert : icon;
  const hint = retry ? "网络连接异常，请稍后重试" : description;
  const centerEmpty = centered && !retry;
  return (
    <div
      role={retry ? "alert" : "status"}
      className={clsx(
        "flex min-h-14 items-center gap-2.5 rounded-panel border border-border-row bg-surface-subtle px-3 py-1 text-[13px] md:min-h-[72px] md:gap-3 md:px-4",
        centerEmpty && "md:justify-center",
        className,
      )}
    >
      <span className="grid size-[30px] shrink-0 place-items-center rounded-control border border-border-row bg-surface text-text-muted">
        <Icon
          className={retry ? "size-4 text-[var(--danger-text)]" : "size-4"}
          aria-hidden="true"
        />
      </span>
      <div className={centerEmpty ? "min-w-0 max-md:flex-1" : "min-w-0 flex-1"}>
        <p className="font-medium text-text-primary">{retry ? `${title}加载失败` : emptyText}</p>
        {hint && <p className="mt-0.5 text-xs text-text-muted">{hint}</p>}
      </div>
      {retry && (
        <Button
          variant="outline"
          size="xs"
          className="shrink-0 text-xs max-md:min-w-11 pointer-coarse:min-h-11"
          loading={retrying}
          aria-label={`重试加载${title}`}
          onClick={retry}
        >
          重试
        </Button>
      )}
    </div>
  );
}
