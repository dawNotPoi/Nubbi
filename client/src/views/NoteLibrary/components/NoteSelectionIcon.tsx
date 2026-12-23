import { Checkbox } from "@/components/ui/checkbox";
import type { ReactElement } from "react";

type NoteSelectionIconProps = {
  checked: boolean;
  partial: boolean;
  disabled?: boolean;
  label: string;
  icon: ReactElement;
  onToggle: (checked: boolean) => void;
};

/**
 * 同一格叠放文档图标和可聚焦的复选框，行内显隐仅取决于本行。
 * @param props 本行的勾选状态、身份图标、可访问名称与选择回调。
 * @returns 固定占位的笔记选择控件。
 */
export function NoteSelectionIcon({
  checked,
  partial,
  disabled,
  label,
  icon,
  onToggle,
}: NoteSelectionIconProps): ReactElement {
  return (
    <span className="note-choice">
      {icon}
      <Checkbox
        aria-label={label}
        checked={checked}
        indeterminate={partial}
        disabled={disabled}
        onCheckedChange={onToggle}
      />
    </span>
  );
}
