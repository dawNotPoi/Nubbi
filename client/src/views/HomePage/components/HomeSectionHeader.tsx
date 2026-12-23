import { ArrowRight } from "lucide-react";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";

interface HomeSectionHeaderProps {
  id: string;
  title: string;
  href: string;
}

/**
 * 桌面首页分区标题右侧只保留完整列表入口。
 * @param props 标题标识、标题文字及列表路由。
 * @returns 分区标题栏。
 */
export default function HomeSectionHeader({
  id,
  title,
  href,
}: HomeSectionHeaderProps): ReactElement {
  return (
    <div className="mb-2 flex min-h-11 flex-wrap items-center justify-between gap-3">
      <h2 id={id} className="text-base font-semibold">
        {title}
      </h2>
      <Link
        to={href}
        aria-label={`查看全部${title}`}
        className="group inline-flex min-h-8 items-center gap-1 rounded-compact text-[13px] font-medium text-text-subtle transition-colors hover:text-text-primary focus-visible:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring motion-reduce:transition-none pointer-coarse:min-h-11"
      >
        查看全部
        <ArrowRight
          aria-hidden="true"
          className="size-3.5 transition-transform duration-150 motion-safe:group-hover:translate-x-0.5 motion-safe:group-focus-visible:translate-x-0.5 motion-reduce:transform-none motion-reduce:transition-none"
        />
      </Link>
    </div>
  );
}
