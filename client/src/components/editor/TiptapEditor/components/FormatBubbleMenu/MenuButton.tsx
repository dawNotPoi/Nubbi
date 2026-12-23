import clsx from "clsx";
import type { ReactElement, ReactNode } from "react";

interface MenuButtonProps {
  active?: boolean;
  children: ReactNode;
  disabled?: boolean;
  label: string;
  onClick: () => void;
}

/**
 * 统一编辑器格式按钮的选中、禁用和操作提示。
 * @param props 命令入口、图标内容与可用状态。
 * @returns 单个格式操作按钮。
 */
const MenuButton = ({
  active,
  children,
  disabled,
  label,
  onClick,
}: MenuButtonProps): ReactElement => (
  <button
    type="button"
    title={label}
    aria-label={label}
    aria-pressed={active}
    disabled={disabled}
    onMouseDown={(event) => event.preventDefault()}
    onClick={onClick}
    className={clsx(
      "tool-feedback flex size-8 items-center justify-center rounded-compact border transition-colors disabled:cursor-not-allowed disabled:opacity-35",
      active
        ? "border-border-strong bg-control-focus text-text-primary"
        : "border-transparent bg-transparent text-text-muted hover:border-border-default hover:text-text-primary",
    )}
  >
    {children}
  </button>
);

export default MenuButton;
