import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Search, X } from "lucide-react";
import { useRef, type ReactElement } from "react";

/** 工作区统一极浅 outline 搜索框属性。 */
interface WorkspaceSearchInputProps {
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
export default function WorkspaceSearchInput({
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
