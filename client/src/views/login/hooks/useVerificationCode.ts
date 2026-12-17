import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { AuthActionResult, VerificationCodeMetadata } from "@/lib/auth/auth-actions";
import { toast } from "@/components/ui/toast";
import { getAuthErrorText } from "../model/authError";
import { useAuthTask } from "./useAuthTask";

/** 验证码用途，避免不同流程共用错误的冷却时间。 */
export type CodePurpose = "register" | "verify" | "reset";
// 冷却记录仅在当前页面运行环境内共享；进行中的请求仍由各 Hook 实例独立加锁。
const deadlines = new Map<string, number>();
const listeners = new Set<() => void>();

/**
 * 订阅验证码状态，切换表单后仍使用同一份截止时间。
 * @param listener React 的状态更新通知。
 * @returns 取消订阅函数。
 */
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * 按邮箱和用途共享内存冷却记录，统一发码行为与后台恢复校时。
 * 不持久化冷却或合并跨实例请求，实际限流以服务端响应为准。
 * @param email 当前邮箱。
 * @param purpose 验证码用途。
 * @param send 既有发码动作。
 * @returns 发码状态、剩余秒数及发送入口。
 */
export function useVerificationCode<T extends VerificationCodeMetadata>(
  email: string,
  purpose: CodePurpose,
  send: (email: string) => Promise<AuthActionResult<T>>,
): {
  busy: boolean;
  requested: boolean;
  remaining: number;
  request: (options?: { silentFailure?: boolean }) => Promise<AuthActionResult<T> | undefined>;
} {
  const key = `${purpose}:${email.trim().toLowerCase()}`;
  const deadline = useSyncExternalStore(subscribe, () => deadlines.get(key) ?? 0);
  const [now, setNow] = useState(Date.now);
  const { busy, run } = useAuthTask();
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));

  useEffect(() => {
    /**
     * @returns 根据真实时钟校正剩余秒数。
     */
    const refresh = (): void => {
      const currentTime = Date.now();
      setNow(currentTime);
      if (currentTime >= deadline && timer !== undefined) window.clearInterval(timer);
    };
    const timer = deadline > Date.now() ? window.setInterval(refresh, 1000) : undefined;
    const initialRefresh = window.setTimeout(refresh, 0);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(initialRefresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [deadline]);

  /**
   * 请求发码，并允许注册流程自行处理已注册账号的下一步。
   * @param options 是否由调用方处理无冷却的业务失败。
   * @returns 服务端结果，冷却或重复请求时不再发起操作。
   */
  const request = useCallback(
    (options?: { silentFailure?: boolean }) =>
      run(async (isMounted) => {
        if ((deadlines.get(key) ?? 0) > Date.now()) return undefined;
        const result = await send(email.trim().toLowerCase());
        const seconds = result.success
          ? (result.data?.cooldownSeconds ?? 60)
          : (result.data?.remainingSeconds ?? 0);
        if (result.success || seconds > 0) {
          deadlines.set(key, Date.now() + seconds * 1000);
          listeners.forEach((listener) => listener());
        }
        if (!isMounted()) return undefined;

        if (result.success) {
          toast.success("已请求发送验证码，请查收邮箱。");
        } else if (seconds > 0) {
          toast.info("近期已请求发送，请查收邮箱或稍后重试。");
        } else if (!options?.silentFailure) {
          toast.error(getAuthErrorText(result.error, "验证码发送失败，请稍后重试。"));
        }
        return result;
      }),
    [key, email, send, run],
  );

  return { busy, requested: deadline > 0, remaining, request };
}
