import MobileListState from "@/components/layout/mobile/MobileListState";
import { Button } from "@/components/ui/button";
import { routes } from "@/utils/routes";
import { ChevronRight } from "lucide-react";
import { useId, type ReactElement } from "react";
import { Link } from "react-router-dom";

interface HomeSectionProps {
  title: string;
  to: string;
  loading: boolean;
  onRetry?: () => void;
  emptyAction: ReactElement;
  children: ReactElement[];
}

/**
 * 两组最近内容独立加载和重试，后台刷新时保留已有列表。
 * @param props 标题、完整列表路径、查询状态、空态操作和当前可见行。
 * @returns 带可访问标题和紧凑反馈的首页分区。
 */
export default function HomeSection({
  title,
  to,
  loading,
  onRetry,
  emptyAction,
  children,
}: HomeSectionProps): ReactElement {
  const titleId = useId();
  const hasRows = children.length > 0;
  return (
    <section aria-labelledby={titleId}>
      <div className="mb-1 flex items-center justify-between">
        <h2 id={titleId} className="text-base font-semibold">
          {title}
        </h2>
        <Link
          aria-label={`查看全部${title}`}
          className="tool-feedback flex min-h-11 items-center gap-1 rounded-control px-1.5 text-[13px] text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          to={to}
          state={{ mobileReturnTo: routes.home }}
        >
          查看全部
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      <div className="divide-y divide-border-row overflow-hidden rounded-panel border border-border-row bg-surface">
        {onRetry && (
          <div className="flex min-h-16 items-center justify-between gap-2 px-3">
            <span role="status" className="text-sm text-text-muted">
              {hasRows ? "刷新失败，仍显示上次内容" : `${title}加载失败`}
            </span>
            <Button variant="ghost" className="text-brand" loading={loading} onClick={onRetry}>
              重试
            </Button>
          </div>
        )}
        {children}
        {!hasRows && !onRetry && (
          loading ? (
            <MobileListState status="loading" rows={2} message={`正在加载${title}…`} />
          ) : (
            <div className="flex min-h-28 items-center justify-center">{emptyAction}</div>
          )
        )}
      </div>
    </section>
  );
}
