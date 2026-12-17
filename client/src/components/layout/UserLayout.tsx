import { RouteContent } from "@/components/routing/RouteContent";
import { RouteErrorBoundary } from "@/components/routing/RouteErrorBoundary";
import { useIsMobile } from "@/hooks/useIsMobile";
import { getMobilePrimaryRoute } from "@/lib/routing/mobile-routes";
import { cn } from "@/lib/utils";
import type { ReactElement } from "react";
import { Outlet, useLocation } from "react-router-dom";
import MobileNavigation from "./MobileNavigation";
import WorkspaceSidebar from "./WorkspaceSidebar";

/**
 * 切换导航和容器属性时保留同一页面内容树，避免断点变化清空 controller 状态。
 * @returns 桌面侧栏或移动端底部导航与稳定的路由内容。
 */
export default function UserLayout(): ReactElement {
  const isMobile = useIsMobile();
  const location = useLocation();
  const showBottomNavigation = isMobile && getMobilePrimaryRoute(location.pathname) !== null;

  return (
    <div className="flex h-[100dvh] min-h-0 overflow-hidden bg-canvas text-text-primary">
      <div className="relative flex h-full min-w-0 flex-1 overflow-hidden">
        {isMobile ? null : <WorkspaceSidebar />}
        <main
          data-button-surface={isMobile ? undefined : "content"}
          className={cn(
            "h-full min-w-0 flex-1 overflow-y-auto",
            !isMobile && "pb-10",
            showBottomNavigation && "pb-[calc(68px+env(safe-area-inset-bottom))]",
          )}
        >
          <RouteContent>
            <Outlet />
          </RouteContent>
        </main>
      </div>
      {showBottomNavigation ? (
        <RouteErrorBoundary scope="navigation" resetKey={location.key}>
          <MobileNavigation />
        </RouteErrorBoundary>
      ) : null}
    </div>
  );
}
