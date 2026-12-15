import clsx from "clsx";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type NoteTitleActionButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "type"
> & {
  icon: ReactNode;
};

export default function NoteTitleActionButton({
  children,
  className,
  icon,
  ...buttonProps
}: NoteTitleActionButtonProps) {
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
