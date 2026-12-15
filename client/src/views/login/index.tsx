import type { ReactElement } from "react";
import { Outlet } from "react-router-dom";
import { PublicOnlyRoute } from "@/components/routing/auth-guards";
import { AuthShell } from "./components/layout/AuthShell";
import "./styles/authShell.css";

/**
 * 为认证子路由共享会话守卫和品牌布局，具体页面由路由选择。
 * @returns 认证守卫、共用布局及当前子路由页面。
 */
export default function AuthLayout(): ReactElement {
  return (
    <PublicOnlyRoute>
      <AuthShell>
        <Outlet />
      </AuthShell>
    </PublicOnlyRoute>
  );
}
