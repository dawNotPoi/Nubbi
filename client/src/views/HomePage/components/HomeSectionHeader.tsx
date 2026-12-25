import { routes } from "@/utils/routes";
import { ArrowRight, ChevronRight } from "lucide-react";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";

interface HomeSectionHeaderProps {
  id: string;
  title: string;
  href?: string;
  mobile?: boolean;
}

/**
 * 仅在分区存在列表内容时渲染「查看全部」链接，避免空分区出现无效出口。
 * @param props 标题及其标识、可选列表地址与手机模式。
 * @returns 带独立读屏名称的分区标题栏。
 */
export default function HomeSectionHeader({
  id,
  title,
  href,
  mobile,
}: HomeSectionHeaderProps): ReactElement {
  const Arrow = mobile ? ChevronRight : ArrowRight;
  return (
    <div className="mb-1 flex min-h-11 items-center justify-between gap-2 md:mb-2.5 md:min-h-8 pointer-coarse:min-h-11">
      <h2 id={id} className="shrink-0 text-sm font-semibold md:text-[15.5px]">
        {title}
      </h2>
      {href && (
        <Link
          to={href}
          state={mobile ? { mobileReturnTo: routes.home } : undefined}
          aria-label={`查看全部${title}`}
          className="group inline-flex min-h-11 items-center gap-1 rounded-compact text-[13px] font-medium text-text-muted hover:text-text-primary focus-visible:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring motion-safe:transition-colors md:min-h-8 pointer-coarse:min-h-11"
        >
          查看全部
          <Arrow
            aria-hidden="true"
            className="size-3.5 motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-hover:translate-x-0.5 motion-safe:group-focus-visible:translate-x-0.5"
          />
        </Link>
      )}
    </div>
  );
}
