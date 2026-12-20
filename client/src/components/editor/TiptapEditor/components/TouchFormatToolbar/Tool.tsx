import type { LucideIcon } from "lucide-react";
import type { ReactElement, SyntheticEvent } from "react";

interface ToolProps {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  disabled?: boolean;
  danger?: boolean;
  arm?: boolean;
  onPress: () => void;
}

/** 在默认焦点转移发生前拦截，不在格式操作中反复重建浏览器选区。 */
function keepSelection(event: SyntheticEvent): void {
  event.preventDefault();
}

/**
 * 一个可触及的命令入口，点击区域与图标的视觉尺寸分开。
 * @param props 命令名称、可执行状态、图标及操作。
 * @returns 保持编辑器聚焦的工具按钮。
 */
export default function Tool({
  icon: Icon,
  label,
  active,
  disabled,
  danger,
  arm,
  onPress,
}: ToolProps): ReactElement {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      data-danger={danger || undefined}
      data-editor-arm={arm || undefined}
      onPointerDown={keepSelection}
      onMouseDown={keepSelection}
      onClick={onPress}
    >
      <Icon aria-hidden size={19} strokeWidth={1.9} />
    </button>
  );
}
