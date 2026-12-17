import { getApiBaseUrl } from "@/utils/env";
import { isSafeInternalPath, routes } from "@/utils/routes";
import { authClient } from "./auth-client";
import { getAuthReturnPath, navigateAfterAuth, refreshAuthSession } from "./auth-navigation";
import { authorizedFetch, ensureAuthCredential } from "./authorized-fetch";

/** 认证操作统一返回结构。 */
export interface AuthActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code?: string;
    message: string;
  };
}

/** 注册完成与后续登录分别确认，避免账号已创建时再次提交注册。 */
export type AuthRegistrationResult =
  | { status: "authenticated" }
  | { status: "registered"; error: { code?: string; message: string } }
  | { status: "failed" | "uncertain"; error: { code?: string; message: string } };

/** 公开认证操作的响应等待上限，超时不代表服务端副作用已撤销。 */
const AUTH_REQUEST_TIMEOUT_MS = 15_000;

interface ApiPayload<T> {
  code?: number;
  message?: string;
  data?: T;
}

/** 发码接口返回的服务端冷却及有效期信息。 */
export interface VerificationCodeMetadata {
  cooldownSeconds?: number;
  expiresInSeconds?: number;
  remainingSeconds?: number;
}

interface RegisterCodeMetadata extends VerificationCodeMetadata {
  emailRegistered?: boolean;
  emailVerified?: boolean;
}

interface AccountDeletionCodeMetadata extends VerificationCodeMetadata {
  email?: string;
}

/**
 * 把未知错误转换为认证操作错误。
 * @param error 未知错误。
 * @param fallback 兜底消息。
 * @returns 统一失败结果。
 */
const toFailure = (error: unknown, fallback: string): AuthActionResult => {
  if (error instanceof Error && error.message.trim()) {
    return { success: false, error: { message: error.message } };
  }
  return { success: false, error: { message: fallback } };
};

/**
 * 调用 Nubbi JSON API 并转换为认证结果。
 * @param path API 路径。
 * @param body JSON 请求体。
 * @param fallback 失败兜底消息。
 * @param authenticated 是否要求当前认证凭证。
 * @returns 统一认证操作结果。
 */
const postAuthApi = async <T>(
  path: string,
  body: unknown,
  fallback: string,
  authenticated = false,
): Promise<AuthActionResult<T>> => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), AUTH_REQUEST_TIMEOUT_MS);
  try {
    const response = authenticated
      ? await authorizedFetch(path, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        })
      : await fetch(`${getApiBaseUrl()}${path}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
    const payload = (await response.json().catch(() => null)) as ApiPayload<T> | null;
    if (response.ok && payload?.code !== 1 && payload?.code !== 0) {
      return {
        success: false,
        error: {
          code: "AUTH_RESULT_UNKNOWN",
          message: "操作结果暂时无法确认，请先检查是否已生效。",
        },
      };
    }
    if (!response.ok || !payload || payload.code === 0) {
      return {
        success: false,
        error: {
          code: response.status >= 500 ? "AUTH_RESULT_UNKNOWN" : undefined,
          message: payload?.message || fallback,
        },
        data: payload?.data,
      };
    }
    return { success: true, data: payload.data };
  } catch {
    return {
      success: false,
      error: {
        code: "AUTH_RESULT_UNKNOWN",
        message: controller.signal.aborted
          ? "请求超时，操作结果暂时无法确认，请先检查是否已生效。"
          : "网络连接中断，操作结果暂时无法确认，请先检查是否已生效。",
      },
    };
  } finally {
    window.clearTimeout(timeout);
  }
};

/**
 * 解析认证动作使用的相对 API 地址。
 * @param path API 相对路径。
 * @returns 完整 API 地址。
 */
const resolveAuthApiUrl = (path: string): string =>
  `${getApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

/**
 * 使用邮箱密码登录。
 * @param email 邮箱地址。
 * @param password 登录密码。
 * @returns 登录结果。
 */
export const signInWithEmail = async (
  email: string,
  password: string,
): Promise<AuthActionResult> => {
  try {
    const { data, error } = await authClient.signIn.email({ email, password });
    if (error)
      return {
        success: false,
        error: { code: error.code, message: error.message ?? "登录失败，请重试。" },
      };
    navigateAfterAuth(getAuthReturnPath());
    return { success: true, data };
  } catch (error) {
    return toFailure(error, "暂时无法登录，请稍后重试。");
  }
};

/** 构造安全的 OAuth 错误回调地址。 */
const buildSocialErrorCallbackURL = (callbackURL: string): string => {
  const loginURL = new URL("/login", window.location.origin);
  try {
    const targetURL = new URL(callbackURL, window.location.origin);
    if (targetURL.origin === window.location.origin) {
      const source = `${targetURL.pathname}${targetURL.search}${targetURL.hash}`;
      if (isSafeInternalPath(source)) loginURL.searchParams.set("source", source);
    }
  } catch {
    // 回调地址无效时安全回退到普通登录页。
  }
  return loginURL.toString();
};

/**
 * 使用原生 OAuth 请求，仅保留 GitHub 桌面弹窗和安全回跳的项目行为。
 * @param provider 用户选择的第三方渠道。
 * @param callbackURL 登录后的回跳地址。
 * @returns 授权结果，取消时返回既有静默错误码。
 */
async function signInSocial(
  provider: "github" | "google",
  callbackURL: string,
): Promise<AuthActionResult> {
  const popup = provider === "github" ? openOAuthPopup() : null;
  try {
    const { data, error } = await authClient.signIn.social({
      provider,
      callbackURL: popup?.callbackURL ?? callbackURL,
      errorCallbackURL: popup?.callbackURL ?? buildSocialErrorCallbackURL(callbackURL),
      disableRedirect: true,
    });
    if (error)
      return {
        success: false,
        error: { code: error.code, message: error.message ?? "第三方登录失败，请重试。" },
      };
    if (!data?.url) throw new Error("认证服务未返回跳转地址。");
    const url = new URL(data.url);
    if (url.protocol !== "https:" && url.protocol !== "http:")
      throw new Error("认证跳转地址无效。");
    if (!popup) {
      window.location.assign(url.href);
      return { success: true };
    }
    popup.navigate(url.href);
    const outcome = await popup.result;
    if (outcome === "cancelled") {
      return { success: false, error: { code: "OAUTH_CANCELLED", message: "用户取消了授权。" } };
    }
    if (outcome !== "completed")
      throw new Error(outcome === "timeout" ? "授权等待超时，请重试。" : "授权未完成，请重试。");
    await refreshAuthSession();
    const session = authClient.$store.atoms.session.get();
    if (session.error || !session.data?.user) throw new Error("暂时无法确认登录状态，请重试。");
    navigateAfterAuth(getAuthReturnPath());
    return { success: true };
  } catch (error) {
    return toFailure(error, "第三方登录暂不可用，请稍后重试。");
  } finally {
    popup?.dispose();
  }
}

/**
 * @param callbackURL 登录成功回调地址。
 * @returns GitHub OAuth 结果。
 */
export const signInWithGitHub = (callbackURL = window.location.href): Promise<AuthActionResult> =>
  signInSocial("github", callbackURL);

/**
 * @param callbackURL 登录成功回调地址。
 * @returns Google OAuth 结果。
 */
export const signInWithGoogle = (callbackURL = window.location.href): Promise<AuthActionResult> =>
  signInSocial("google", callbackURL);

/**
 * @returns 退出结果；成功后整页进入登录，失败保留当前页面供用户重试。
 */
export async function signOut(): Promise<AuthActionResult> {
  try {
    const { error } = await authClient.signOut();
    if (error) return { success: false, error: { message: error.message ?? "退出失败，请重试。" } };
    navigateAfterAuth(routes.login);
    return { success: true };
  } catch (error) {
    return toFailure(error, "退出失败，请重试。");
  }
}

/**
 * @param email 邮箱地址。
 * @returns 注册验证码发送结果。
 */
export const sendRegisterCode = (email: string): Promise<AuthActionResult<RegisterCodeMetadata>> =>
  postAuthApi<RegisterCodeMetadata>(
    "/auth/register/send-code",
    { email },
    "验证码发送失败，请稍后重试。",
  );

/**
 * 完成注册并通过统一邮箱登录入口确认会话。
 * @param input 注册字段。
 * @returns 注册及自动登录结果。
 */
export const registerWithCode = async (input: {
  email: string;
  password: string;
  code: string;
}): Promise<AuthRegistrationResult> => {
  const registered = await postAuthApi(
    "/auth/register/email",
    input,
    "注册失败，请检查验证码后重试。",
  );
  if (!registered.success) {
    return {
      status: registered.error?.code === "AUTH_RESULT_UNKNOWN" ? "uncertain" : "failed",
      error: registered.error ?? { message: "注册失败，请检查验证码后重试。" },
    };
  }
  const signedIn = await signInWithEmail(input.email, input.password);
  return signedIn.success
    ? { status: "authenticated" }
    : { status: "registered", error: signedIn.error ?? { message: "暂时无法登录，请重试。" } };
};

/**
 * @param email 邮箱地址。
 * @returns 密码重置验证码发送结果。
 */
export const requestPasswordReset = (
  email: string,
): Promise<AuthActionResult<VerificationCodeMetadata>> =>
  postAuthApi<VerificationCodeMetadata>(
    "/auth/password/reset/send-code",
    { email },
    "密码重置验证码发送失败，请稍后重试。",
  );

/**
 * @param email 邮箱。
 * @param code 验证码。
 * @param newPassword 新密码。
 * @returns 重置结果。
 */
export const resetPasswordWithCode = (
  email: string,
  code: string,
  newPassword: string,
): Promise<AuthActionResult> =>
  postAuthApi(
    "/auth/password/reset-by-code",
    { email, code, newPassword },
    "重置密码失败，请检查验证码后重试。",
  );

/**
 * @param email 邮箱地址。
 * @returns 邮箱验证码重发结果。
 */
export const resendVerificationCode = (
  email: string,
): Promise<AuthActionResult<VerificationCodeMetadata>> =>
  postAuthApi<VerificationCodeMetadata>(
    "/auth/email/resend-verification-code",
    { email },
    "验证码发送失败，请稍后重试。",
  );

/**
 * @param email 邮箱。
 * @param code 验证码。
 * @returns 邮箱验证结果。
 */
export const verifyEmailWithCode = (email: string, code: string): Promise<AuthActionResult> =>
  postAuthApi("/auth/email/verify-by-code", { email, code }, "邮箱验证失败，请检查验证码后重试。");

/**
 * @returns 账号注销验证码发送结果。
 */
export const sendAccountDeletionCode = (): Promise<AuthActionResult<AccountDeletionCodeMetadata>> =>
  postAuthApi<AccountDeletionCodeMetadata>(
    "/auth/account/delete/send-code",
    {},
    "注销验证码发送失败，请稍后重试。",
    true,
  );

/**
 * 注销仍使用项目验证码接口，随后由原生会话确认结果。
 * @param code 注销验证码。
 * @returns 明确成功、失败或结果不确定的注销结果。
 */
export const deleteAccountWithCode = async (code: string): Promise<AuthActionResult> => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), AUTH_REQUEST_TIMEOUT_MS);
  try {
    const credential = await ensureAuthCredential();
    if (!credential)
      return { success: false, error: { message: "暂时无法确认登录状态，请重试。" } };
    const response = await fetch(resolveAuthApiUrl("/auth/account/delete/confirm"), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${credential.token}`,
        "Content-Type": "application/json",
      },
      credentials: "omit",
      body: JSON.stringify({ code, confirmed: true }),
      signal: controller.signal,
    });
    const payload = (await response.json().catch(() => null)) as ApiPayload<unknown> | null;
    if (!response.ok || payload?.code !== 1) {
      const message = payload?.message || "账号注销失败，请检查验证码后重试。";
      await refreshAuthSession();
      return { success: false, error: { message }, data: payload?.data };
    }
    navigateAfterAuth(routes.login);
    return { success: true, data: payload.data };
  } catch (error) {
    await refreshAuthSession();
    const session = authClient.$store.atoms.session.get();
    if (!session.error && !session.isPending && !session.data) {
      navigateAfterAuth(routes.login);
      return { success: true };
    }
    return toFailure(error, "账号注销结果无法确认，请稍后重试。");
  } finally {
    window.clearTimeout(timeout);
  }
};

/**
 * @param imageUrl 新头像地址。
 * @returns 头像更新结果。
 */
export const updateAuthAvatar = async (
  imageUrl: string,
): Promise<AuthActionResult<{ image: string }>> => {
  const result = await postAuthApi<{ image: string }>(
    "/auth/avatar/update",
    { imageUrl },
    "头像更新失败",
    true,
  );
  if (result.success) await refreshAuthSession();
  return result;
};

/** 弹窗只报告流程结果；真实身份仍由服务端会话确认。 */
type OAuthPopupResult = "completed" | "failed" | "cancelled" | "timeout";

/** 单次 OAuth 窗口的生命周期，不保存认证凭证。 */
interface OAuthPopup {
  callbackURL: string;
  result: Promise<OAuthPopupResult>;
  /**
   * @param url 已校验的提供方地址。
   * @returns 无返回值。
   */
  navigate(url: string): void;
  /**
   * @returns 释放监听器、定时器并关闭窗口。
   */
  dispose(): void;
}

const POPUP_TIMEOUT_MS = 3 * 60 * 1000;
const POPUP_MESSAGE_TYPE = "nubbi:oauth-complete";

/**
 * 在用户点击的同步调用栈中打开窗口，避免异步请求后触发弹窗拦截。
 * @returns 桌面端弹窗；移动端或被拦截时返回 null，调用方沿用整页跳转。
 */
const openOAuthPopup = (): OAuthPopup | null => {
  if (
    typeof BroadcastChannel === "undefined" ||
    window.matchMedia("(max-width: 767px), (pointer: coarse)").matches
  )
    return null;
  const attempt = crypto.randomUUID();
  const width = 520;
  const height = 680;
  const left = Math.max(0, window.screenX + (window.outerWidth - width) / 2);
  const top = Math.max(0, window.screenY + (window.outerHeight - height) / 2);
  const popup = window.open(
    "about:blank",
    `nubbi-github-${attempt}`,
    `popup=yes,width=${width},height=${height},left=${left},top=${top}`,
  );
  if (!popup) return null;
  if (import.meta.env.DEV) console.debug("[oauth-popup] opened");
  popup.document.title = "正在连接 GitHub · NUBBI";
  popup.document.body.textContent = "正在连接 GitHub，请稍候…";

  const callback = new URL("/oauth-callback.html", window.location.origin);
  callback.searchParams.set("attempt", attempt);
  let settle: (result: OAuthPopupResult) => void;
  const result = new Promise<OAuthPopupResult>((resolve) => {
    settle = resolve;
  });
  let finished = false;

  /** 清理所有监听，确保关闭窗口后不会继续发布过期结果。 */
  const finish = (outcome: OAuthPopupResult): void => {
    if (finished) return;
    finished = true;
    if (import.meta.env.DEV) console.debug("[oauth-popup]", outcome);
    channel.close();
    window.removeEventListener("pagehide", onPageHide);
    window.clearInterval(closedTimer);
    window.clearTimeout(timeoutTimer);
    popup.close();
    settle(outcome);
  };
  /** 同源专用频道按随机标记隔离本次回调，不信任通知中的身份数据。 */
  const onMessage = (event: MessageEvent<unknown>): void => {
    if (event.origin !== window.location.origin) return;
    const data = event.data;
    if (
      typeof data !== "object" ||
      data === null ||
      !("type" in data) ||
      data.type !== POPUP_MESSAGE_TYPE ||
      !("attempt" in data) ||
      data.attempt !== attempt ||
      !("outcome" in data) ||
      (data.outcome !== "completed" && data.outcome !== "cancelled" && data.outcome !== "failed")
    )
      return;
    finish(data.outcome);
  };
  /** 原页面离开时关闭子窗口，不让旧授权流程留在后台。 */
  const onPageHide = (): void => finish("cancelled");
  const closedTimer = window.setInterval(() => {
    if (popup.closed) finish("cancelled");
  }, 500);
  const timeoutTimer = window.setTimeout(() => finish("timeout"), POPUP_TIMEOUT_MS);
  // 跨站跳转可能切断 opener；同源频道不依赖跨窗口引用的存续。
  const channel = new BroadcastChannel(`nubbi:oauth:${attempt}`);
  channel.onmessage = onMessage;
  window.addEventListener("pagehide", onPageHide);

  return {
    callbackURL: callback.toString(),
    result,
    /**
     * 授权窗口仍有效时才跳转到返回的登录地址。
     * @param url 登录提供方的跳转地址。
     * @returns 无返回值。
     */
    navigate(url) {
      if (import.meta.env.DEV) console.debug("[oauth-popup] navigating");
      if (!finished) popup.location.replace(url);
    },
    dispose: () => finish("cancelled"),
  };
};
