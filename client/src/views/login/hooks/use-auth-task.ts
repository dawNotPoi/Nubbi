import { useCallback, useEffect, useRef, useState } from "react";

/** 表单请求的同步锁与当前步骤存活检查。 */
interface AuthTask {
  busy: boolean;
  run<T>(work: (isCurrent: () => boolean) => Promise<T>): Promise<T | undefined>;
}

/**
 * 同步阻止重复请求；卸载后不再更新表单或触发旧步骤的跳转。
 * @returns 请求状态与执行入口。
 */
export function useAuthTask(): AuthTask {
  const active = useRef(true);
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  /**
   * 在当前表单实例内串行执行操作，回调自行决定是否提交晚到结果。
   * @param work 接收表单存活检查的异步操作。
   * @returns 操作结果，重复调用或已离开表单时为空。
   */
  const run = useCallback(async <T,>(work: (isCurrent: () => boolean) => Promise<T>): Promise<T | undefined> => {
    if (locked.current || !active.current) return undefined;
    locked.current = true;
    setBusy(true);
    try {
      return await work(() => active.current);
    } finally {
      locked.current = false;
      if (active.current) setBusy(false);
    }
  }, []);
  return { busy, run };
}
