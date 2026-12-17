import { authClient, type AuthSession } from "./auth-client";
import { isSafeAuthReturnPath, resolveAuthSource, withSource } from "@/utils/auth";
import { routes } from "@/utils/routes";

const navigationController = new AbortController();
let started = false;
let previousIdentity: string | null | undefined;
let refreshRequest: Promise<void> | null = null;

/** 身份导航开始后中止旧页面请求；新文档会创建新的信号。 */
export const authNavigationSignal = navigationController.signal;

/**
 * @returns 是否正在离开旧登录会话所在的文档。
 */
export const isAuthNavigating = (): boolean => authNavigationSignal.aborted;

/**
 * @returns 当前文档是否已完成首次会话确认，避免匿名后台刷新卸载正在填写的表单。
 */
export const hasConfirmedSession = (): boolean => previousIdentity !== undefined;

/**
 * @param listener 导航开始通知。
 * @returns 取消订阅函数。
 */
export function subscribeAuthNavigation(listener: () => void): () => void {
  authNavigationSignal.addEventListener("abort", listener);
  return () => authNavigationSignal.removeEventListener("abort", listener);
}

/**
 * @returns 当前业务地址，或认证页携带的安全回跳目标。
 */
export function getAuthReturnPath(): string {
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  return isSafeAuthReturnPath(current)
    ? current
    : resolveAuthSource(new URLSearchParams(window.location.search).get("source"));
}

/**
 * 身份变化通过整页导航重建应用，同时使旧文档中的业务任务失效。
 * @param path 已由业务选择的站内目标，仍限制为同源地址。
 * @returns 无返回值。
 */
export function navigateAfterAuth(path: string): void {
  if (isAuthNavigating()) return;
  const target = new URL(path, window.location.origin);
  if (target.origin !== window.location.origin) throw new Error("认证回跳必须是站内地址。");
  navigationController.abort(new DOMException("登录身份已变化", "AbortError"));
  window.location.replace(target.href);
}

/**
 * @returns 无返回值；确认登录失效后保留安全来源整页进入登录。
 */
function navigateToSignIn(): void {
  navigateAfterAuth(withSource(routes.login, getAuthReturnPath()));
}

/**
 * 通过原生 refetch 更新同一个会话 store，不额外保存用户状态。
 * @returns 原生会话确认完成。
 */
export function refreshAuthSession(): Promise<void> {
  if (refreshRequest) return refreshRequest;
  const request: Promise<void> = authClient.$store.atoms.session
    .get()
    .refetch({
      query: { disableCookieCache: true },
    })
    .then(async () => {
      // 焦点刷新可能接替本次请求，等待原生 store 中的最新请求完成。
      if (authClient.$store.atoms.session.get().isRefetching) {
        await new Promise<void>((resolve) => {
          const unsubscribe = authClient.$store.atoms.session.listen(() => {
            if (authClient.$store.atoms.session.get().isRefetching) return;
            unsubscribe();
            resolve();
          });
        });
      }
    })
    .finally(() => {
      if (refreshRequest === request) refreshRequest = null;
    });
  refreshRequest = request;
  return request;
}

/**
 * @returns 无返回值；只在明确身份改变时重建，首次恢复与续期保持当前文档。
 */
function observeSession(): void {
  const { data, error, isPending } = authClient.$store.atoms.session.get();
  if (isPending || (error && error.status !== 401)) return;
  const identity = data ? `${data.user.id}:${data.session.id}` : null;
  if (previousIdentity === undefined) {
    previousIdentity = identity;
    return;
  }
  if (identity === previousIdentity) return;
  previousIdentity = identity;
  if (identity) navigateAfterAuth(getAuthReturnPath());
  else navigateToSignIn();
}

/**
 * @returns 无返回值；应用启动时接入原生同步，禁止从 BFCache 恢复旧账号内存。
 */
export function startAuthNavigation(): void {
  if (started) return;
  started = true;
  authClient.$store.atoms.session.subscribe(observeSession);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) window.location.reload();
  });
}

/**
 * @returns 当前原生会话；导航已开始或未登录时拒绝新的业务操作。
 */
export function requireSession(): AuthSession {
  authNavigationSignal.throwIfAborted();
  const { data, isPending } = authClient.$store.atoms.session.get();
  if (isPending || !data) throw new Error("当前没有可用的登录会话");
  return data;
}

/**
 * @param session 异步操作开始时的原生会话。
 * @returns 结果是否仍属于当前文档的登录会话。
 */
export function isCurrentSession(session: AuthSession | null): boolean {
  const current = authClient.$store.atoms.session.get().data;
  return (
    !isAuthNavigating() &&
    !!session &&
    current?.session.id === session.session.id &&
    current?.user.id === session.user.id
  );
}

/**
 * @param session 异步操作开始时的原生会话。
 * @returns 无返回值；旧任务不可继续发送请求或写入缓存。
 */
export function assertCurrentSession(session: AuthSession): void {
  if (!isCurrentSession(session)) throw new Error("登录会话已变化，请重试当前操作");
}
