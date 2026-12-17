/**
 * 去掉基础地址尾部斜杠，供调用方直接拼接接口路径。
 * @param value 配置地址或当前浏览器地址。
 * @returns 无尾部斜杠的地址。
 */
const trimTrailingSlash = (value: string): string => {
  return value.replace(/\/+$/, "");
};

/**
 * @returns 配置的 API 基础地址，未配置时使用当前站点。
 */
export const getApiBaseUrl = (): string => {
  const apiUrl = import.meta.env.VITE_API_URL?.trim();
  return trimTrailingSlash(apiUrl || window.location.origin);
};

/**
 * @returns 配置的认证基础地址，未配置时沿用 API 地址。
 */
export const getAuthBaseUrl = (): string => {
  const authUrl = import.meta.env.VITE_AUTH_URL?.trim();
  if (authUrl) return trimTrailingSlash(authUrl);

  return getApiBaseUrl();
};

/**
 * @returns 配置的 Socket 基础地址，未配置时使用当前站点。
 */
export const getSocketBaseUrl = (): string => {
  const socketUrl = import.meta.env.VITE_SOCKET_URL?.trim();
  return trimTrailingSlash(socketUrl || window.location.origin);
};
