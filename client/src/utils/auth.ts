import { isSafeInternalPath, routes } from "./routes";

const AUTH_ENTRY_PATHS = new Set([
  routes.login,
  routes.register,
  routes.resetPassword,
]);

/**
 * 判断认证完成后的返回地址是否为安全且不会自循环的站内页面。
 * @param path 待检查的相对地址。
 * @returns 可安全回跳业务页时为 true。
 */
export const isSafeAuthReturnPath = (
  path?: string | null,
): path is string => {
  if (!isSafeInternalPath(path) || path.includes("\\")) return false;
  try {
    const base = new URL("https://nubbi.invalid");
    const target = new URL(path, base);
    const normalizedPath = decodeURIComponent(target.pathname).replace(/\/+$/, "").toLowerCase() || "/";
    return (
      target.origin === base.origin && !AUTH_ENTRY_PATHS.has(normalizedPath)
    );
  } catch {
    return false;
  }
};

/**
 * 校验登录回跳目标，无效或缺失时返回首页。
 * @param source URL 查询参数中的候选路径。
 * @returns 安全的站内业务地址。
 */
export const resolveAuthSource = (
  source?: string | null,
): string => isSafeAuthReturnPath(source) ? source : routes.home;

/**
 * 切换认证页面时仅携带已校验的业务回跳目标，不传递表单字段。
 * @param pathname 目标认证页面路径。
 * @param source 由 resolveAuthSource 得到的安全目标。
 * @returns 认证页面地址，默认首页无需额外查询参数。
 */
export const withSource = (pathname: string, source: string): string =>
  source === routes.home ? pathname : `${pathname}?${new URLSearchParams({ source })}`;

/**
 * 跳转登录页并携带当前站内返回地址。
 * @returns 无返回值。
 */
export const redirectToLogin = (): void => {
  const source = encodeURIComponent(
    `${window.location.pathname}${window.location.search}${window.location.hash}`,
  );
  window.location.href = `${routes.login}?source=${source}`;
};

/**
 * 解析 OAuth 回调错误为用户可读文本。
 * @param search URL 查询字符串。
 * @returns 错误文本；不存在错误时为 null。
 */
export const getAuthCallbackErrorMessage = (search: string): string | null => {
  const params = new URLSearchParams(search);
  const rawError =
    params.get("error_description") ||
    params.get("error_message") ||
    params.get("message") ||
    params.get("error");
  if (!rawError) return null;
  const normalized = rawError.toLowerCase();
  if (isAuthCallbackCancelled(search)) return null;
  if (normalized.includes("state")) return "第三方登录状态校验失败，请重新发起登录。";
  if (normalized.includes("callback")) return "第三方登录回调失败，请检查回调地址配置。";
  if (normalized.includes("account")) return "账号关联失败，请先使用已绑定方式登录。";
  if (normalized.includes("email")) return "第三方账号未返回可用邮箱，暂时无法登录。";
  if (normalized.includes("oauth")) return "第三方登录失败，请检查 OAuth 配置。";
  return rawError;
};

/**
 * 通过提供方的明确错误码识别用户取消，供整页回跳与弹窗共用。
 * @param search OAuth 回跳查询字符串。
 * @returns 是否为用户主动取消授权。
 */
export const isAuthCallbackCancelled = (search: string): boolean => {
  const code = new URLSearchParams(search).get("error")?.toLowerCase();
  return code === "access_denied" || code === "oauth_cancelled";
};
