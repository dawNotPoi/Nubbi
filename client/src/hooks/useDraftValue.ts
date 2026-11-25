import { useState, type Dispatch, type SetStateAction } from "react";

/**
 * 保留本地编辑值，外部数据更新时采用新值。
 * @param source 当前外部值。
 * @returns 草稿值及其更新函数。
 */
export function useDraftValue<T>(source: T): [T, Dispatch<SetStateAction<T>>] {
  const [previous, setPrevious] = useState(() => source);
  const [draft, setDraft] = useState(() => source);
  if (!Object.is(previous, source)) {
    setPrevious(() => source);
    setDraft(() => source);
  }
  return [draft, setDraft];
}
