import { useAuthSessionSnapshot } from "@/hooks/useAuthSessionSnapshot";
import { resolveAuthReturnTo } from "@/utils/auth";
import { routes } from "@/utils/routes";
import type { PropsWithChildren, ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { RoutePending } from "./route-pending";

/**
 * 在会话明确认证前隔离受保护页面，避免渲染旧账号业务树。
 * @param props 受保护路由的子节点。
 * @returns 轻量确认提示、登录跳转或受保护内容。
 */
export function ProtectedRoute({ children }: PropsWithChildren): ReactNode {
  const { status } = useAuthSessionSnapshot();
  const location = useLocation();
  if (status === "checking") return <RoutePending label="正在确认登录状态" />;
  if (status === "authenticated") return children;
  const returnTo = encodeURIComponent(
    `${location.pathname}${location.search}${location.hash}`,
  );
  return (
    <Navigate
      to={`${routes.login}?returnTo=${returnTo}`}
      state={{ from: location }}
      replace
    />
  );
}

/**
 * 在公共认证页面中等待会话确认，并在认证完成后执行安全站内跳转。
 * @param props 公共认证路由的子节点。
 * @returns 轻量确认提示、认证页面或目标页跳转。
 */
export function PublicOnlyRoute({ children }: PropsWithChildren): ReactNode {
  const { initialized, operation, status } = useAuthSessionSnapshot();
  const location = useLocation();

  if (status === "checking") {
    const authenticationInProgress =
      initialized &&
      (operation === "signingIn" || operation === "redirecting");
    if (authenticationInProgress) return children;
    return <RoutePending label="正在确认登录状态" />;
  }
  if (status === "anonymous" || status === "unavailable") return children;
  const queryReturnTo = new URLSearchParams(location.search).get("returnTo");
  const stateFrom = (
    location.state as
      | {
          from?: {
            pathname?: string;
            search?: string;
            hash?: string;
          };
        }
      | undefined
  )?.from;
  const stateReturnTo = stateFrom
    ? `${stateFrom.pathname || ""}${stateFrom.search || ""}${stateFrom.hash || ""}`
    : "";

  return (
    <Navigate
      replace
      to={resolveAuthReturnTo([queryReturnTo, stateReturnTo], routes.home)}
    />
  );
}
