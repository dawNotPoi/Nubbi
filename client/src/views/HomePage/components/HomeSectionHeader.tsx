import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import type { ReactElement } from "react";
import { useNavigate } from "react-router-dom";

interface HomeSectionHeaderProps {
  id: string;
  title: string;
  href: string;
  children: ReactElement;
}

/**
 * 对齐桌面首页两处分区标题及操作，创建动作保留各自的业务状态。
 * @param props 标题、列表路由和创建按钮。
 * @returns 分区标题栏。
 */
export default function HomeSectionHeader({
  id,
  title,
  href,
  children,
}: HomeSectionHeaderProps): ReactElement {
  const navigate = useNavigate();
  return (
    <div className="mb-2 flex min-h-11 flex-wrap items-center justify-between gap-3">
      <h2 id={id} className="text-sm font-semibold">
        {title}
      </h2>
      <div className="workspace-page__actions">
        <Button
          variant="ghost"
          size="lg"
          className="px-3 text-text-muted"
          aria-label={`查看全部${title}`}
          onClick={() => navigate(href)}
        >
          查看全部
          <ArrowRight aria-hidden="true" />
        </Button>
        {children}
      </div>
    </div>
  );
}
