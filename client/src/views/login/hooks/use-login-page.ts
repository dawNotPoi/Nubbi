import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "@/components/ui/toast";
import { useAuth } from "@/hooks/useAuth";
import { getAuthCallbackErrorMessage, resolveAuthReturnTo } from "@/utils/auth";
import { routes } from "@/utils/routes";
import { getAuthErrorText } from "../model/auth-error";

const SESSION_NOTICE_ID = "auth-session-unavailable";

/** 当前步骤仅保存跨表单必须保留的上下文，密码只用于紧接着的邮箱验证。 */
type AuthStep =
  | { kind: "login"; email: string; notice?: string }
  | { kind: "register" }
  | { kind: "verify"; email: string; password?: string }
  | { kind: "reset"; email: string };

/** 登录页面可消费的步骤、展示信息与流程动作，字段状态仍由各表单持有。 */
interface LoginPageModel {
  step: AuthStep;
  title: string;
  description: string;
  callbackURL: string;
  formRef: RefObject<HTMLDivElement | null>;
  handleKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  showLogin: (email: string, notice?: string) => void;
  showRegister: () => void;
  showVerification: (email: string, password?: string) => void;
  showPasswordReset: (email: string) => void;
  completePasswordReset: (email: string) => void;
}

/**
 * 管理登录页面的步骤切换、安全回跳、回调错误与焦点，认证状态仍来自唯一协调器。
 * @returns 页面组合认证组件所需的展示信息与动作。
 */
export function useLoginPage(): LoginPageModel {
  const navigate = useNavigate();
  const location = useLocation();
  const { status, operation, error, logout, retrySession } = useAuth();
  const [step, setStep] = useState<AuthStep>({ kind: "login", email: "" });
  const formRef = useRef<HTMLDivElement>(null);
  const previousStep = useRef(step.kind);
  const handledCallback = useRef<string | null>(null);
  const stateFrom = (
    location.state as { from?: { pathname?: string; search?: string; hash?: string } } | undefined
  )?.from;
  const returnTo = resolveAuthReturnTo([
    new URLSearchParams(location.search).get("returnTo"),
    stateFrom ? `${stateFrom.pathname ?? ""}${stateFrom.search ?? ""}${stateFrom.hash ?? ""}` : "",
  ], routes.home);

  useEffect(() => {
    if (previousStep.current === step.kind) return;
    previousStep.current = step.kind;
    formRef.current?.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus();
  }, [step.kind]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (!params.has("error") && !params.has("error_description") && !params.has("error_message") && !params.has("message")) {
      handledCallback.current = null;
      return;
    }
    if (handledCallback.current === location.search) return;
    handledCallback.current = location.search;
    const callbackError = getAuthCallbackErrorMessage(location.search);
    if (callbackError) {
      toast.error(getAuthErrorText(
        { code: params.get("error")?.toUpperCase(), message: callbackError },
        "第三方登录失败，请重新尝试。",
      ));
    }
    ["error", "error_description", "error_message", "message"].forEach(key => params.delete(key));
    navigate({
      pathname: location.pathname,
      search: params.toString() ? `?${params}` : "",
      hash: location.hash,
    }, { replace: true, state: location.state });
  }, [location.search, location.pathname, location.hash, location.state, navigate]);

  useEffect(() => {
    if (status !== "unavailable") {
      toast.dismiss(SESSION_NOTICE_ID);
      return;
    }
    toast.add({
      id: SESSION_NOTICE_ID,
      type: "info",
      title: "连接暂时中断，原页面已保留。",
      timeout: 0,
      actionProps: {
        children: operation === "refreshing" ? "正在确认…" : "重新确认",
        className: "min-h-11 px-2",
        disabled: operation !== "idle",
        onClick: () => { void retrySession(); },
      },
    });
  }, [status, operation, retrySession]);

  useEffect(() => () => toast.dismiss(SESSION_NOTICE_ID), []);

  useEffect(() => {
    if (operation !== "signOutFailed") return;
    toast.add({
      id: "auth-sign-out-failed",
      type: "error",
      title: error || "退出未完成，请重试。",
      timeout: 0,
      actionProps: { children: "重试退出", onClick: () => { void logout(); } },
    });
    return () => toast.dismiss("auth-sign-out-failed");
  }, [operation, error, logout]);

  /**
   * 离开当前步骤同时释放临时密码，只保留后续登录需要的邮箱。
   * @param email 后续登录邮箱。
   * @param notice 上一步的明确结果。
   * @returns 无返回值。
   */
  const showLogin = (email: string, notice?: string): void => setStep({ kind: "login", email, notice });

  /**
   * 切换到注册步骤，释放上一流程的临时上下文。
   * @returns 无返回值。
   */
  const showRegister = (): void => setStep({ kind: "register" });

  /**
   * 切换到邮箱验证，密码仅供紧接着的登录使用。
   * @param email 待验证邮箱。
   * @param password 登录失败后暂存的密码，注册流程不提供。
   * @returns 无返回值。
   */
  const showVerification = (email: string, password?: string): void => setStep({ kind: "verify", email, password });

  /**
   * 进入密码找回，只保留账号邮箱。
   * @param email 需要重置密码的邮箱。
   * @returns 无返回值。
   */
  const showPasswordReset = (email: string): void => setStep({ kind: "reset", email });

  /**
   * 密码重置完成后返回登录，保留邮箱和明确的结果提示。
   * @param email 已完成密码重置的邮箱。
   * @returns 无返回值。
   */
  const completePasswordReset = (email: string): void => showLogin(email, "密码已更新，请使用新密码登录。");

  /**
   * 中文候选确认不同时触发表单提交。
   * @param event 认证区域的键盘事件。
   * @returns 无返回值。
   */
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault();
  };

  const title = step.kind === "register" ? "给灵感一个家" : step.kind === "verify" ? "验证你的邮箱" : step.kind === "reset" ? "找回你的账号" : "欢迎回来";
  const description = step.kind === "register" ? "创建账号，开始收藏你的好想法。" : step.kind === "verify" ? `请验证 ${step.email}` : step.kind === "reset" ? "通过邮箱验证，设置新的登录密码。" : "你的灵感小站，一直在这里。";

  return {
    step,
    title,
    description,
    callbackURL: `${window.location.origin}${returnTo}`,
    formRef,
    handleKeyDown,
    showLogin,
    showRegister,
    showVerification,
    showPasswordReset,
    completePasswordReset,
  };
}
