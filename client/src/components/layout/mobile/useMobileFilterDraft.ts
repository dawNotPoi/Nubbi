import { useState, type Dispatch, type SetStateAction } from "react";

interface MobileFilterDraft<T> {
  open: boolean;
  draft: T;
  setDraft: Dispatch<SetStateAction<T>>;
  onOpenChange: (open: boolean) => void;
  apply: () => void;
}

/**
 * 在打开抽屉的事件中复制已应用条件。即使关闭动效尚未结束，再打开也不会继承弃用的草稿。
 * @param value 当前列表实际使用的筛选值。
 * @param onApply 用户确认后一次提交完整条件的动作。
 * @returns 面板开关、本次编辑的草稿和提交入口。
 */
export function useMobileFilterDraft<T>(
  value: T,
  onApply: (value: T) => void,
): MobileFilterDraft<T> {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);

  /**
   * @param next 抽屉下一次的打开状态。
   * @returns 无返回值。
   */
  function onOpenChange(next: boolean): void {
    if (next) setDraft(value);
    setOpen(next);
  }

  /**
   * 关闭和下滑不经过此处，列表只在明确应用时更新。
   * @returns 无返回值。
   */
  function apply(): void {
    onApply(draft);
    setOpen(false);
  }

  return { open, draft, setDraft, onOpenChange, apply };
}
