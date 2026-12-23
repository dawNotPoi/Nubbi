import { useCallback, useEffect, useRef, useState } from "react";

/** 当前 Hook 实例内的同步防重入与组件挂载检查。 */
interface AuthTask {
  busy: boolean;
  run<T>(work: (isMounted: () => boolean) => Promise<T>): Promise<T | undefined>;
}

/**
 * 同步阻止当前实例重复执行，由调用方检查挂载状态后提交结果。
 * 不提供请求排队、网络取消、跨实例互斥或请求参数版本检查。
 * @returns 请求状态与执行入口。
 */
export function useAuthTask(): AuthTask {
  const mounted = useRef(true);
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /**
   * 当前实例忙碌时忽略新调用，异步操作自行决定是否提交卸载后的结果。
   * @param work 接收组件挂载检查的异步操作。
   * @returns 操作结果；调用开始时已卸载或已有操作在执行则返回空。
   */
  const run = useCallback(
    async <T>(work: (isMounted: () => boolean) => Promise<T>): Promise<T | undefined> => {
      if (locked.current || !mounted.current) return undefined;
      locked.current = true;
      setBusy(true);

      try {
        return await work(() => mounted.current);
      } finally {
        locked.current = false;
        if (mounted.current) setBusy(false);
      }
    },
    [],
  );

  return { busy, run };
}
