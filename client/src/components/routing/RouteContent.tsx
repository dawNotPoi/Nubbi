import { Suspense, type PropsWithChildren, type ReactElement } from "react";
import { matchPath, useLocation } from "react-router-dom";
import { routes } from "@/utils/routes";
import { RouteErrorBoundary } from "./RouteErrorBoundary";
import { RoutePending } from "./RoutePending";

/**
 * 隔离页面加载与异常，导航恢复时不重挂载正常的页面内容。
 * @param props 路由页面或嵌套路由内容。
 * @returns 含加载提示与导航恢复能力的页面内容。
 */
export function RouteContent({ children }: PropsWithChildren): ReactElement {
  const location = useLocation();
  const authPage = [routes.login, routes.register, routes.resetPassword].some((path) =>
    matchPath({ path, end: true }, location.pathname),
  );
  return (
    <RouteErrorBoundary scope="page" resetKey={location.key} authPage={authPage}>
      <Suspense fallback={<RoutePending />}>{children}</Suspense>
    </RouteErrorBoundary>
  );
}
