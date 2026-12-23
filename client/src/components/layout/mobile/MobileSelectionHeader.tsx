import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ReactElement } from "react";
import { Header } from "../Header";

/** 44px 按钮接近页头高度，焦点环向内绘制，避免被页头边界裁切。 */
const SELECTION_ACTION_CLASS =
  "h-11 min-w-11 px-2 text-[15px] font-normal focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring";

interface MobileSelectionHeaderProps {
  selectedCount: number;
  onCancel: () => void;
  /** 批量请求期间锁定当前目标，避免中途改选。 */
  disabled?: boolean;
  /** 全选范围由页面决定，没有对应能力时不展示入口。 */
  selectAll?: {
    checked: boolean;
    onChange: (checked: boolean) => void;
  };
}

/**
 * 左右操作列等宽，让计数在全选按钮切换或缺省时保持居中。
 * @param props 有效选择数量、取消动作和可选的全选控制。
 * @returns 独立选择模式的手机顶栏。
 */
export default function MobileSelectionHeader({
  selectedCount,
  onCancel,
  selectAll,
  disabled = false,
}: MobileSelectionHeaderProps): ReactElement {
  return (
    <Header className="border-border-row bg-surface">
      <div className="grid grid-cols-[76px_minmax(0,1fr)_76px] items-center">
        <Button
          className={cn(SELECTION_ACTION_CLASS, "justify-self-start")}
          disabled={disabled}
          variant="ghost"
          onClick={onCancel}
        >
          取消
        </Button>
        <span
          aria-live="polite"
          className="truncate text-center text-[15px] font-medium text-text-primary"
        >
          已选择 {selectedCount} 项
        </span>
        {selectAll ? (
          <Button
            className={cn(SELECTION_ACTION_CLASS, "justify-self-end text-brand")}
            disabled={disabled}
            variant="ghost"
            onClick={() => selectAll.onChange(!selectAll.checked)}
          >
            {selectAll.checked ? "取消全选" : "全选"}
          </Button>
        ) : null}
      </div>
    </Header>
  );
}
