import { getApiBaseUrl } from "@/utils/env";
import { authClient, type AuthSession } from "./auth-client";
import {
  assertCurrentSession,
  isCurrentSession,
  authNavigationSignal,
  refreshAuthSession,
} from "./auth-navigation";

const JWT_REFRESH_WINDOW_MS = 2 * 60 * 1000;

/** 业务请求凭据绑定原生登录会话，不表示另一份登录状态。 */
export interface AuthCredential {
  authSession: AuthSession;
  token: string;
  expiresAt: number;
}

let credential: AuthCredential | null = null;
let pending: { authSession: AuthSession; promise: Promise<AuthCredential | null> } | null = null;

/**
 * @param token 服务端已拒绝的 JWT。
 * @returns 无返回值；晚到的拒绝不清除更新后的凭据。
 */
function discardAuthCredential(token: string): void {
  if (credential?.token === token) credential = null;
}

authNavigationSignal.addEventListener("abort", () => {
  credential = null;
  pending = null;
});

/**
 * @param token 服务端 JWT。
 * @returns 用于账号核对和缓存期限的声明，验签仍由服务端负责。
 */
function readTokenClaims(token: string): { userId: string; expiresAt: number } | null {
  try {
    const encoded = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload: unknown = JSON.parse(
      atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=")),
    );
    if (!payload || typeof payload !== "object" || !("sub" in payload) || !("exp" in payload))
      return null;
    return typeof payload.sub === "string" &&
      typeof payload.exp === "number" &&
      Number.isFinite(payload.exp)
      ? { userId: payload.sub, expiresAt: payload.exp * 1000 }
      : null;
  } catch {
    return null;
  }
}

/**
 * 按需取得 JWT；并发请求共用获取过程，已更新的凭据不会因旧 401 再次刷新。
 * @param rejectedToken 已被服务端拒绝的旧 token，不能再次用于请求。
 * @returns 当前会话的凭据，无法确认时为 null。
 */
export async function ensureAuthCredential(rejectedToken?: string): Promise<AuthCredential | null> {
  authNavigationSignal.throwIfAborted();
  if (rejectedToken) discardAuthCredential(rejectedToken);
  let authSession: AuthSession | null = authClient.$store.atoms.session.get().data;
  if (!authSession) {
    await refreshAuthSession();
    authSession = authClient.$store.atoms.session.get().data;
  }
  if (!authSession) return null;
  if (
    credential &&
    isCurrentSession(credential.authSession) &&
    credential.token !== rejectedToken &&
    credential.expiresAt > Date.now() + JWT_REFRESH_WINDOW_MS
  )
    return credential;
  if (pending && isCurrentSession(pending.authSession)) return pending.promise;

  const requestedSession = authSession;
  const promise = (async (): Promise<AuthCredential | null> => {
    const { data, error } = await authClient.token();
    assertCurrentSession(requestedSession);
    if (error || !data?.token) {
      if (error?.status === 401) await refreshAuthSession();
      return null;
    }
    const claims = readTokenClaims(data.token);
    if (!claims || claims.expiresAt <= Date.now()) return null;
    if (claims.userId !== requestedSession.user.id) {
      await refreshAuthSession();
      return null;
    }
    credential = { authSession: requestedSession, token: data.token, expiresAt: claims.expiresAt };
    return credential;
  })();
  pending = { authSession, promise };
  try {
    return await promise;
  } finally {
    if (pending?.promise === promise) pending = null;
  }
}

const AUTH_REJECTED_HEADER = "X-Auth-Rejected";
const BEFORE_HANDLER_REJECTION = "before-handler";

/** 当前会话无法提供业务请求凭据。 */
export class AuthCredentialUnavailableError extends Error {
  /**
   * @returns 可识别的凭据不可用错误。
   */
  constructor() {
    super("暂时无法确认登录状态，请重试。");
    this.name = "AuthCredentialUnavailableError";
  }
}

/**
 * @param body 请求体。
 * @returns 是否能在认证前置拒绝后安全重放。
 */
function isReplayableRequestBody(body: RequestInit["body"]): boolean {
  return (
    body == null ||
    typeof body === "string" ||
    body instanceof URLSearchParams ||
    body instanceof FormData ||
    body instanceof Blob ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  );
}

/**
 * @param url 业务 API 地址。
 * @returns 同源完整地址，禁止向站外发送凭据。
 */
function resolveApiUrl(url: string): string {
  const base = getApiBaseUrl() || window.location.origin;
  const target = new URL(
    /^https?:\/\//i.test(url) ? url : `${base}${url.startsWith("/") ? url : `/${url}`}`,
  );
  if (target.origin !== new URL(base).origin) throw new Error("授权请求不能发送到站外地址。");
  return target.href;
}

/**
 * @param response 服务端响应。
 * @returns 认证是否在业务执行前明确拒绝。
 */
function isBeforeHandlerRejection(response: Response): boolean {
  return (
    response.status === 401 &&
    response.headers.get(AUTH_REJECTED_HEADER)?.trim().toLowerCase() === BEFORE_HANDLER_REJECTION
  );
}

/**
 * 读取响应体前后仍检查原会话，避免导航前晚到的数据写回旧业务。
 * @param response 原生响应。
 * @param authSession 请求发起时的登录会话。
 * @returns 保留原生响应元数据和读取方式的响应。
 */
function guardResponse(response: Response, authSession: AuthSession): Response {
  for (const method of ["json", "text", "blob", "arrayBuffer", "formData"] as const) {
    const read = response[method].bind(response);
    Object.defineProperty(response, method, {
      value: async () => {
        assertCurrentSession(authSession);
        const value: unknown = await read();
        assertCurrentSession(authSession);
        return value;
      },
    });
  }
  const clone = response.clone.bind(response);
  Object.defineProperty(response, "clone", { value: () => guardResponse(clone(), authSession) });
  return response;
}

/**
 * 携带原生插件签发的 JWT；明确前置拒绝且同会话时最多重试一次。
 * @param url 业务 API 地址。
 * @param init 原生 fetch 参数。
 * @returns 带旧会话隔离的原生响应。
 */
export async function authorizedFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const captured = await ensureAuthCredential();
  if (!captured) throw new AuthCredentialUnavailableError();
  const signal = init.signal
    ? AbortSignal.any([init.signal, authNavigationSignal])
    : authNavigationSignal;

  /**
   * @param token 本次使用的 JWT。
   * @returns 原生响应。
   */
  const send = async (token: string): Promise<Response> => {
    assertCurrentSession(captured.authSession);
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(resolveApiUrl(url), {
      ...init,
      credentials: "omit",
      headers,
      signal,
    });
    assertCurrentSession(captured.authSession);
    return response;
  };

  let token = captured.token;
  let response = await send(token);
  if (isBeforeHandlerRejection(response) && isReplayableRequestBody(init.body)) {
    await response.body?.cancel();
    const refreshed = await ensureAuthCredential(captured.token);
    assertCurrentSession(captured.authSession);
    if (!refreshed) throw new AuthCredentialUnavailableError();
    token = refreshed.token;
    response = await send(token);
  }
  if (isBeforeHandlerRejection(response)) {
    discardAuthCredential(token);
    await refreshAuthSession();
  }
  return guardResponse(response, captured.authSession);
}
