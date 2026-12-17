import clsx from "clsx";
import type { ReactElement, ButtonHTMLAttributes, ReactNode } from "react";

type NoteTitleActionButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type"> & {
  icon: ReactNode;
};

/**
 * 为笔记标题旁的操作提供一致的图标和文字布局。
 * @param props 图标、文案和按钮交互属性。
 * @returns 标题区操作按钮。
 */
export default function NoteTitleActionButton({
  children,
  className,
  icon,
  ...buttonProps
}: NoteTitleActionButtonProps): ReactElement {
  return (
    <button
      {...buttonProps}
      className={clsx(
        "inline-flex min-h-7 items-center gap-1.5 rounded-compact px-1.5 text-xs font-medium text-text-muted tool-feedback hover:text-text-primary focus-visible:outline-2 focus-visible:outline-focus-ring pointer-coarse:min-h-11 [&_svg]:size-3.5",
        className,
      )}
      type="button"
    >
      {icon}
      <span>{children}</span>
    </button>
  );
}
