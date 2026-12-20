import { Button } from "@/components/ui/button";
import type { ReactElement } from "react";

/**
 * 沿用共享抽屉底部留白，让长筛选列表滚动期间操作区始终避让安全区。
 * @param props 恢复草稿默认值和提交本次选择的动作。
 * @returns 筛选面板的固定操作区。
 */
export default function MobileFilterActions({
  onReset,
  onApply,
}: {
  onReset: () => void;
  onApply: () => void;
}): ReactElement {
  return (
    <div className="sticky bottom-0 -mx-4 mt-3 -mb-[var(--sheet-bottom-space)] flex gap-2 border-t border-border-row bg-surface px-4 pt-3 pb-[var(--sheet-bottom-space)]">
      <Button className="h-11 flex-1" variant="ghost" onClick={onReset}>
        重置
      </Button>
      <Button className="h-11 flex-1" variant="primary" onClick={onApply}>
        应用
      </Button>
    </div>
  );
}
