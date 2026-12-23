import { STATUS_LABELS } from "@/lib/note/library";
import type { NoteStatus } from "@shared/contracts/note";
import { useId, type ReactElement } from "react";

const STATUSES = ["inbox", "active", "archived"] as const satisfies readonly NoteStatus[];

/**
 * 使用独立单选组，切换处理进度不会联动发布状态。
 * @param props 当前进度、保存期间的禁用状态和属性写入动作。
 * @returns 与笔记库状态名称一致的三项选择。
 */
export default function MobileNoteStatus({
  value,
  disabled,
  onChange,
}: {
  value: NoteStatus;
  disabled: boolean;
  onChange: (status: NoteStatus) => void;
}): ReactElement {
  const group = useId();
  return (
    <fieldset className="min-w-0 px-2.5 pt-1 pb-2" disabled={disabled}>
      <legend className="text-sm text-text-muted">笔记状态</legend>
      <div className="grid grid-cols-3 gap-1 rounded-control bg-bg-panel p-1">
        {STATUSES.map((status) => (
          <label key={status} className="relative min-w-0 cursor-pointer">
            <input
              className="peer sr-only"
              type="radio"
              name={group}
              checked={value === status}
              onChange={() => onChange(status)}
            />
            <span className="grid min-h-11 place-items-center rounded-compact text-sm text-text-muted peer-checked:bg-surface peer-checked:font-medium peer-checked:text-text-primary peer-checked:shadow-[var(--shadow-xs)] peer-focus-visible:ring-2 peer-focus-visible:ring-focus-ring">
              {STATUS_LABELS[status]}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
