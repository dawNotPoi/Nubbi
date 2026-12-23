import { TAG_STYLES } from "@/lib/note/tag-style";
import { Check } from "lucide-react";
import type { ReactElement } from "react";
import { NOTE_TAG_COLORS, type NoteTagColor } from "@shared/note-tag-color";

const COLOR_NAMES: Record<NoteTagColor, string> = {
  sky: "天蓝",
  emerald: "翠绿",
  amber: "琥珀",
  violet: "紫",
  rose: "玫瑰",
  orange: "橙",
  cyan: "青",
  lime: "黄绿",
};

/**
 * @param props 共用色组（混合时为空）、忙碌状态与提交动作。
 * @returns 单项和批量通用的色板。
 */
export function TagPalette({
  color: current,
  disabled,
  onSelect,
}: {
  color?: NoteTagColor;
  disabled: boolean;
  onSelect: (color: NoteTagColor) => void;
}): ReactElement {
  return (
    <div role="group" aria-label="标签颜色" className="flex flex-wrap gap-1 py-1">
      {NOTE_TAG_COLORS.map((color) => (
        <button
          key={color}
          type="button"
          disabled={disabled}
          aria-label={COLOR_NAMES[color]}
          title={COLOR_NAMES[color]}
          aria-pressed={current === color}
          className={`${TAG_STYLES[color]} grid size-9 place-items-center rounded-control tool-feedback focus-visible:outline-2 focus-visible:outline-focus-ring max-md:size-11`}
          onClick={() => onSelect(color)}
        >
          <span className="grid size-6 place-items-center rounded-full bg-[var(--tag-bg)] text-[var(--tag-text)]">
            {current === color && <Check aria-hidden="true" className="size-4" />}
          </span>
        </button>
      ))}
    </div>
  );
}
