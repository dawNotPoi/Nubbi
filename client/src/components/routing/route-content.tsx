import { Suspense, type PropsWithChildren, type ReactElement } from "react";
import { useLocation } from "react-router-dom";
import { RouteErrorBoundary } from "./route-error-boundary";
import { RoutePending } from "./route-pending";

/**
 * 隔离页面加载与异常，导航恢复时不重挂载正常的页面内容。
 * @param props 路由页面或嵌套路由内容。
 * @returns 含加载提示与导航恢复能力的页面内容。
 */
export function RouteContent({ children }: PropsWithChildren): ReactElement {
  const location = useLocation();
  return (
    <RouteErrorBoundary scope="page" resetKey={location.key}>
      <Suspense fallback={<RoutePending />}>{children}</Suspense>
    </RouteErrorBoundary>
  );
}
