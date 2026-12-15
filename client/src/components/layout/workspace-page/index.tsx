import {
  WorkspaceHeaderContext,
  useWorkspaceSecondaryVariant,
  type WorkspaceSecondaryVariant,
} from "./context";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Search, X } from "lucide-react";
import {
  useRef,
  type ReactElement,
  type ReactNode,
} from "react";
import "./workspace-page.css";

/** 桌面工作区一级路由壳层属性。 */
export interface WorkspacePageShellProps {
  /** 顶栏面包屑当前路由中文名称，如「笔记」「文件」「会议」。 */
  breadcrumbLabel: string;
  /** 外层容器附加类名。 */
  className?: string;
  /** 内容主区附加类名。 */
  contentClassName?: string;
  /** 需要挂载在路由顶层的轻量反馈节点（如 contextHolder）。 */
  topSlot?: ReactNode;
  /** 页面主体内容。 */
  children: ReactNode;
}

/**
 * 为笔记、文件、会议等桌面一级路由提供统一的顶栏面包屑与居中内容容器。
 * @param props 路由面包屑文案、附加类名与主体内容。
 * @returns 对齐基线的桌面工作区壳层。
 */
export function WorkspacePageShell({
  breadcrumbLabel,
  className,
  contentClassName,
  topSlot,
  children,
}: WorkspacePageShellProps): ReactElement {
  return (
    <div className={cn("workspace-page", className)}>
      {topSlot}
      <Header>
        <nav aria-label="面包屑" className="flex items-center gap-2 px-2 text-[13px] text-text-muted">
          <span>工作区</span>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="text-text-primary">{breadcrumbLabel}</span>
        </nav>
      </Header>
      <main className={cn("workspace-page__content", contentClassName)}>
        {children}
      </main>
    </div>
  );
}

/** 桌面工作区统一页头属性。 */
export interface WorkspacePageHeaderProps {
  /** 页头左侧 38px 中性细框内的线性图标。 */
  icon: ReactNode;
  /** 页面一级中文标题。 */
  title: string;
  /** 右侧操作区次级按钮的统一风格，默认 outline，可切换为 ghost。 */
  secondaryVariant?: WorkspaceSecondaryVariant;
  /** 右侧操作按钮组（次级动作 + 主蓝 CTA）。 */
  actions?: ReactNode;
  /** 页头外层附加类名。 */
  className?: string;
}

/**
 * 渲染三路由对齐的中性细框页头，并通过上下文向次级按钮透传 outline / ghost 风格。
 * @param props 图标、中文标题、次级按钮风格与操作节点。
 * @returns 统一高度与基线的页头区域。
 */
export function WorkspacePageHeader({
  icon,
  title,
  secondaryVariant = "outline",
  actions,
  className,
}: WorkspacePageHeaderProps): ReactElement {
  return (
    <header className={cn("workspace-page__header", className)}>
      <div className="workspace-page__title-group">
        <span className="workspace-page__icon" aria-hidden="true">
          {icon}
        </span>
        <h1 className="workspace-page__title">{title}</h1>
      </div>
      {actions ? (
        <WorkspaceHeaderContext.Provider value={secondaryVariant}>
          <div className="workspace-page__actions">{actions}</div>
        </WorkspaceHeaderContext.Provider>
      ) : null}
    </header>
  );
}

/** 工作区页头次级操作按钮属性。 */
export interface WorkspaceHeaderSecondaryButtonProps {
  /** 按钮图标。 */
  icon?: ReactNode;
  /** 显式覆写 outline / ghost，未传则继承 WorkspacePageHeader 的配置。 */
  variant?: WorkspaceSecondaryVariant;
  /** 加载中状态。 */
  loading?: boolean;
  /** 禁用状态。 */
  disabled?: boolean;
  /** 点击回调。 */
  onClick?: () => void;
  /** 按钮文案。 */
  children: ReactNode;
  /** 附加类名。 */
  className?: string;
  /** 无障碍标签。 */
  ariaLabel?: string;
}

/**
 * 封装页头次级操作按钮，默认响应 WorkspacePageHeader 的 outline / ghost 配置。
 * @param props 图标、文案、变体覆写与交互状态。
 * @returns 与主按钮等高对齐的次级操作按钮。
 */
export function WorkspaceHeaderSecondaryButton({
  icon,
  variant,
  loading,
  disabled,
  onClick,
  children,
  className,
  ariaLabel,
}: WorkspaceHeaderSecondaryButtonProps): ReactElement {
  const resolvedVariant = useWorkspaceSecondaryVariant(variant);
  return (
    <Button
      aria-label={ariaLabel}
      className={cn("h-9 rounded-control px-3.5 font-medium", className)}
      disabled={disabled}
      icon={icon}
      loading={loading}
      onClick={onClick}
      size="lg"
      variant={resolvedVariant}
    >
      {children}
    </Button>
  );
}

/** 桌面工作区统一工具栏属性。 */
export interface WorkspacePageToolbarProps {
  /** 左侧主上下文区（搜索框、目录面包屑或范围 Tabs）。 */
  left?: ReactNode;
  /** 右侧筛选与轻量工具区。 */
  right?: ReactNode;
  /** 附加类名。 */
  className?: string;
}

/**
 * 渲染统一最小高度与底部分割线的工作区工具栏。
 * @param props 左右插槽与附加类名。
 * @returns 对齐节奏的工具栏容器。
 */
export function WorkspacePageToolbar({
  left,
  right,
  className,
}: WorkspacePageToolbarProps): ReactElement {
  return (
    <div className={cn("workspace-page__toolbar", className)}>
      <div className="workspace-page__toolbar-left">{left}</div>
      {right ? <div className="workspace-page__toolbar-right">{right}</div> : null}
    </div>
  );
}

/** 工作区统一极浅 outline 搜索框属性。 */
export interface WorkspaceSearchInputProps {
  /** 当前搜索文本。 */
  value: string;
  /** 文本变更回调。 */
  onChange: (value: string) => void;
  /** 占位提示文案。 */
  placeholder: string;
  /** 无障碍名称。 */
  ariaLabel: string;
  /** 容器宽度等附加类名。 */
  className?: string;
}

/**
 * 为笔记与文件页提供统一的极浅 outline 搜索框与一键清空交互。
 * @param props 受控文本、变更回调、占位符与样式类名。
 * @returns 带搜索图标与清空按钮的受控搜索框。
 */
export function WorkspaceSearchInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className,
}: WorkspaceSearchInputProps): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className={cn("workspace-search", className)}>
      <Search aria-hidden="true" className="workspace-search__icon" />
      <input
        ref={inputRef}
        aria-label={ariaLabel}
        className="workspace-search__input"
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        type="text"
        value={value}
      />
      {value ? (
        <Button
          aria-label="清除搜索"
          className="workspace-search__clear"
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
          size="icon-xs"
          variant="ghost"
        >
          <X aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}
