import * as React from "react";
import { Button as BaseButton } from "@base-ui/react/button";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * 按钮尺寸同时拥有 hit box 与 icon visual size，业务调用端不再修正内部 SVG 几何。
 */
const buttonVariants = cva(
  "nubbi-button inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control text-sm font-medium leading-none max-md:min-h-11 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      pressable: { true: "nubbi-pressable" },
      variant: {
        default: "nubbi-button-default",
        primary: "nubbi-button-primary",
        "primary-outline": "nubbi-button-primary-outline",
        destructive: "nubbi-button-destructive",
        outline: "nubbi-button-outline",
        filter: "nubbi-button-filter [&_svg[data-indicator]]:size-3",
        secondary: "nubbi-button-secondary",
        ghost: "nubbi-button-ghost",
        link: "nubbi-button-link underline-offset-4 hover:underline",
      },
      size: {
        default: "h-8 px-3 [&_svg]:size-4",
        xs: "h-7 rounded-compact px-2 [&_svg]:size-[14px]",
        sm: "h-[30px] rounded-compact px-3 [&_svg]:size-4",
        toolbar: "h-8 rounded-compact px-2 [&_svg]:size-4",
        lg: "h-9 rounded-control px-4 [&_svg]:size-4",
        icon: "size-8 max-md:min-w-11 [&_svg]:size-4",
        "icon-sm": "size-[30px] rounded-compact max-md:min-w-11 [&_svg]:size-4",
        "icon-xs": "size-7 rounded-compact max-md:min-w-11 [&_svg]:size-[14px]",
        "icon-compact":
          "size-7 rounded-compact max-md:min-h-0 [&_svg]:size-[var(--icon-size-list)] pointer-coarse:size-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

/** 共享按钮属性，保留链接组合与加载期间的禁用行为。 */
export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
}

/**
 * 统一按钮样式与交互，链接组合复用 Base UI 的属性、事件和 ref 合并能力。
 * @param props 按钮外观、状态和原生属性。
 * @param ref 按钮或组合子元素的引用。
 * @returns 按钮或保留原生语义的子元素。
 */
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant,
    size,
    pressable,
    asChild = false,
    loading = false,
    icon,
    children,
    disabled,
    type,
    ...props
  },
  ref,
) {
  const classes = cn(buttonVariants({ variant, size, pressable, className }));
  const unavailable = disabled || loading;
  const child = asChild ? React.Children.only(children) : undefined;
  const renderedChild = useRender({
    enabled: asChild,
    render: React.isValidElement(child) ? child : undefined,
    ref,
    props: {
      ...props,
      disabled: unavailable,
      type,
      className: classes,
      "aria-busy": loading || undefined,
    },
  });

  if (asChild) return renderedChild;

  return (
    <BaseButton
      {...props}
      ref={ref}
      type={type ?? "button"}
      className={classes}
      disabled={unavailable}
      focusableWhenDisabled={loading}
      aria-busy={loading || props["aria-busy"]}
    >
      {loading ? (
        <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
      ) : (
        icon
      )}
      {children}
    </BaseButton>
  );
});
Button.displayName = "Button";

// eslint-disable-next-line react-refresh/only-export-components
export { Button, buttonVariants };
