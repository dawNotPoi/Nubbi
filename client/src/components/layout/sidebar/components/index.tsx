import clsx from "clsx";
import { FC } from "react";
import { NavLink, NavLinkProps } from "react-router-dom";

// eslint-disable-next-line react-refresh/only-export-components
export * from "./Tree";

/**
 * 为主导航统一行高、图标和当前页面反馈。
 * @param props 路由链接与显示内容。
 * @returns 保留链接语义的导航项。
 */
export const MenuItemContainer: FC<NavLinkProps & { secondary?: boolean }> = ({
  children,
  className,
  to,
  secondary = false,
  ...props
}) => {
  return (
    <NavLink
      to={to}
      className={({ isActive, isPending, isTransitioning }) =>
        clsx(
          "nubbi-pressable nubbi-sidebar-nav cursor-pointer font-normal hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
          typeof className === "function" ? className({ isActive, isPending, isTransitioning }) : className,
          isActive && "font-medium text-text-primary",
          !isActive && (secondary ? "text-text-muted" : "text-text-primary"),
        )
      }
      {...props}
    >
      {children}
    </NavLink>
  );
};
