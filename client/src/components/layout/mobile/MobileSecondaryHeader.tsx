import { routes } from "@/utils/routes";
import { ArrowLeft } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Header } from "../Header";
import MobileHeaderActionButton from "./MobileHeaderActionButton";
import { useMobileReturnTo } from "./useMobileReturnTo";

type MobileSecondaryHeaderProps = {
  title: string;
  action?: ReactNode;
  fallback?: string;
};

/**
 * 返回时优先恢复从更多面板跳转前的来源页。
 * @param props 标题、右侧操作和备用返回地址。
 * @returns 二级页面页头。
 */
export default function MobileSecondaryHeader({
  action,
  fallback = routes.home,
  title,
}: MobileSecondaryHeaderProps): ReactElement {
  const navigate = useNavigate();
  const returnTo = useMobileReturnTo(fallback);

  return (
    <Header className="border-border-row bg-surface">
      <div className="grid h-full grid-cols-[44px_minmax(0,1fr)_44px] items-center gap-1">
        <MobileHeaderActionButton
          label="返回"
          icon={ArrowLeft}
          onClick={() => navigate(returnTo)}
        />
        <div className="truncate text-center text-[15px] font-medium text-text-primary">
          {title}
        </div>
        <div className="grid size-11 place-items-center">{action}</div>
      </div>
    </Header>
  );
}
