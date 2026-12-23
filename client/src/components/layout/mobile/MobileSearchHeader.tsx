import { Input } from "@/components/ui/input";
import { ArrowLeft, X } from "lucide-react";
import { useRef, type ReactElement } from "react";
import { Header } from "../Header";
import MobileHeaderActionButton from "./MobileHeaderActionButton";

interface MobileSearchHeaderProps {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  onBack: () => void;
}

/**
 * 搜索词由页面控制，清除后仍留在搜索框，返回时才退出搜索。
 * @param props 搜索名称、占位提示、当前关键词、输入与返回动作。
 * @returns 进入时自动聚焦的手机搜索顶栏。
 */
export default function MobileSearchHeader({
  label,
  placeholder = label,
  value,
  onChange,
  onBack,
}: MobileSearchHeaderProps): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);

  /**
   * 清除按钮会随关键词一起消失，将焦点交还输入框以便继续键入。
   * @returns 无返回值。
   */
  function clearSearch(): void {
    onChange("");
    inputRef.current?.focus();
  }

  return (
    <Header className="border-border-row bg-surface">
      <div className="flex items-center gap-1.5">
        <MobileHeaderActionButton label="退出搜索" icon={ArrowLeft} onClick={onBack} />
        <div className="relative min-w-0 flex-1">
          <Input
            ref={inputRef}
            autoFocus
            aria-label={label}
            className="h-11 border-transparent bg-bg-hover pr-12 text-[16px] [--input-focus-width:1px] focus-visible:border-focus-border focus-visible:bg-surface"
            enterKeyHint="search"
            placeholder={placeholder}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
          {value ? (
            <div className="absolute right-0 top-0">
              <MobileHeaderActionButton label="清除搜索" icon={X} onClick={clearSearch} />
            </div>
          ) : null}
        </div>
      </div>
    </Header>
  );
}
