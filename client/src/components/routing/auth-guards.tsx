import { authClient } from "@/lib/auth/auth-client";
import { hasConfirmedSession } from "@/lib/auth/auth-navigation";
import { resolveAuthSource } from "@/utils/auth";
import { routes } from "@/utils/routes";
import type { PropsWithChildren, ReactNode } from "react";
import { Navigate, useLocation, useSearchParams } from "react-router-dom";
import { RoutePending } from "./route-pending";

/**
 * 在会话明确认证前隔离受保护页面，避免渲染旧账号业务树。
 * @param props 受保护路由的子节点。
 * @returns 轻量确认提示、登录跳转或受保护内容。
 */
export function ProtectedRoute({ children }: PropsWithChildren): ReactNode {
  const { data: session, isPending } = authClient.useSession();
  const location = useLocation();
  if (isPending && !hasConfirmedSession()) return <RoutePending label="正在确认登录状态" />;
  if (session?.user) return children;
  const source = encodeURIComponent(
    `${location.pathname}${location.search}${location.hash}`,
  );
  return (
    <Navigate
      to={`${routes.login}?source=${source}`}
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
  const { data: session, isPending } = authClient.useSession();
  const [searchParams] = useSearchParams();

  if (isPending && !hasConfirmedSession()) return <RoutePending label="正在确认登录状态" />;
  if (!session?.user) return children;
  return (
    <Navigate
      replace
      to={resolveAuthSource(searchParams.get("source"))}
    />
  );
}
