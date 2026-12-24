import { Button } from "@/components/ui/button";
import { routes } from "@/utils/routes";
import { ChevronRight } from "lucide-react";
import { useId, type ReactElement } from "react";
import { Link } from "react-router-dom";
import HomeSectionStatus from "../HomeSectionStatus";

interface HomeSectionProps {
  title: string;
  to: string;
  loading: boolean;
  onRetry?: () => void;
  emptyText: string;
  footer?: ReactElement;
  children: ReactElement[];
}

/**
 * 各分区独立加载和重试，后台刷新时保留已有列表，底栏操作常驻。
 * @param props 标题、完整列表路径、查询状态、空态文字、可选底栏和当前可见行。
 * @returns 带可访问标题和紧凑反馈的首页分区。
 */
export default function HomeSection({
  title,
  to,
  loading,
  onRetry,
  emptyText,
  footer,
  children,
}: HomeSectionProps): ReactElement {
  const titleId = useId();
  const hasRows = children.length > 0;
  const showStatus = !hasRows && !onRetry;
  const content = showStatus ? (
    <HomeSectionStatus className={footer ? "min-h-[68px] rounded-none border-0 bg-surface" : undefined}>
      {loading ? (
        <>
          <span className="sr-only">正在加载{title}…</span>
          <span
            aria-hidden="true"
            className="h-3.5 w-24 rounded-compact bg-skeleton motion-safe:animate-pulse"
          />
        </>
      ) : (
        emptyText
      )}
    </HomeSectionStatus>
  ) : (
    <div className="divide-y divide-border-row">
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
    </div>
  );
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
      {showStatus && !footer ? (
        content
      ) : (
        <div className="overflow-hidden rounded-panel border border-border-row bg-surface">
          {content}
          {footer}
        </div>
      )}
    </section>
  );
}
