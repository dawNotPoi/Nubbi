import { toast } from "@/components/ui/toast";
import {
  withSource,
  getAuthCallbackErrorMessage,
  resolveAuthSource,
} from "@/utils/auth";
import { routes } from "@/utils/routes";
import { useEffect, useRef, type ReactElement } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AuthCard } from "../components/layout/AuthCard";
import { LoginForm } from "../components/login/LoginForm";
import { getAuthErrorText } from "../model/authError";
import { authText } from "../model/authText";

/**
 * 组合登录卡片及注册、重置入口；认证成功后的跳转统一交给路由守卫。
 * @returns 登录页面内容。
 */
export default function LoginPage(): ReactElement {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const source = resolveAuthSource(searchParams.get("source"));
  useOAuthCallback();

  return (
    <AuthCard step="login" text={authText.pages.login}>
      <LoginForm
        onResetPassword={() =>
          navigate(withSource(routes.resetPassword, source))
        }
        onRegister={() =>
          navigate(withSource(routes.register, source))
        }
      />
    </AuthCard>
  );
}

/**
 * 在登录入口提示一次 OAuth 回调错误，再清理错误参数；取消授权保持静默。
 * @returns 无返回值。
 */
function useOAuthCallback(): void {
  const location = useLocation();
  const navigate = useNavigate();
  const handledCallback = useRef<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (
      !params.has("error") &&
      !params.has("error_description") &&
      !params.has("error_message") &&
      !params.has("message")
    ) {
      handledCallback.current = null;
      return;
    }
    if (handledCallback.current === location.search) return;
    handledCallback.current = location.search;
    const callbackError = getAuthCallbackErrorMessage(location.search);
    if (callbackError) {
      toast.error(
        getAuthErrorText(
          { code: params.get("error")?.toUpperCase(), message: callbackError },
          "第三方登录失败，请重新尝试。",
        ),
      );
    }
    ["error", "error_description", "error_message", "message"].forEach((key) =>
      params.delete(key),
    );
    navigate(
      {
        pathname: location.pathname,
        search: params.toString() ? `?${params}` : "",
        hash: location.hash,
      },
      { replace: true, state: location.state },
    );
  }, [
    location.search,
    location.pathname,
    location.hash,
    location.state,
    navigate,
  ]);
}
