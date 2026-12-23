import { Clock3 } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type ReactElement, type RefObject } from "react";
import { useIsMobile } from "@/hooks/useIsMobile";
import { Input } from "./input";
import { Popover } from "./popover";
import "./time-picker.css";

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));

/** 展开时从当前时、分开始排列，两列可独立滚动；方向键沿用单选组行为。 */
function TimeColumn({
  label,
  values,
  selected,
  select,
  groupName,
  min,
  initialFocus,
}: {
  label: string;
  groupName: string;
  min?: string;
  values: string[];
  selected: string;
  select: (value: string) => void;
  initialFocus?: RefObject<HTMLInputElement | null>;
}): ReactElement {
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const active = list.current?.querySelector<HTMLInputElement>("input:checked")?.parentElement;
    if (list.current && active) list.current.scrollTop = active.offsetTop;
  }, []);
  return (
    <div className="time-column" role="radiogroup" aria-label={label}>
      <span className="time-column-title" aria-hidden="true">
        {label}
      </span>
      <div className="time-values" ref={list}>
        {values.map((value) => (
          <label key={value}>
            <input
              type="radio"
              name={groupName}
              disabled={Boolean(min && value < min)}
              value={value}
              checked={value === selected}
              ref={value === (selected || min || values[0]) ? initialFocus : undefined}
              onChange={() => select(value)}
            />
            <span>{value}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

/** 受控的本地时分输入，最早可选时刻使用 HH:mm。 */
interface TimePickerProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  disabled?: boolean;
}

/**
 * 桌面支持直接输入或两列选择，手机沿用系统时间选择器。
 * @param props 字段标识、本地时刻、可选下限及变更处理。
 * @returns 具有单一表单值的时间控件。
 */
export function TimePicker({
  id,
  label,
  value,
  onChange,
  min,
  disabled,
}: TimePickerProps): ReactElement {
  const mobile = useIsMobile();
  const group = useRef<HTMLDivElement>(null);
  const name = useId();
  const hourFocus = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);

  const [hour, minute] = value.split(":");
  return (
    <div ref={group} className="nubbi-time-field" data-native={mobile || undefined}>
      <Input
        id={id}
        type="time"
        value={value}
        min={min}
        required
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
      {mobile ? (
        <Clock3 className="time-native-icon" aria-hidden="true" />
      ) : (
        <Popover
          open={open}
          onOpen={() => setOpen(true)}
          onClose={() => setOpen(false)}
          initialFocus={hourFocus}
          anchorGroup={group}
          ariaLabel={label}
          className="nubbi-time-popover home-workspace"
          trigger={
            <button type="button" className="time-clock" aria-label={label} disabled={disabled}>
              <Clock3 aria-hidden="true" />
            </button>
          }
        >
          {open && (
            <div className="time-columns">
              <TimeColumn
                label="小时"
                groupName={name + "-hour"}
                min={min?.slice(0, 2)}
                values={HOURS}
                selected={hour}
                initialFocus={hourFocus}
                select={(next) => {
                  const candidate = next + ":" + (minute || "00");
                  onChange(min && candidate < min ? min : candidate);
                }}
              />
              <TimeColumn
                label="分钟"
                groupName={name + "-minute"}
                min={
                  min && (hour || min.slice(0, 2)) === min.slice(0, 2) ? min.slice(3) : undefined
                }
                values={MINUTES}
                selected={minute || ""}
                select={(next) => onChange((hour || min?.slice(0, 2) || "00") + ":" + next)}
              />
            </div>
          )}
        </Popover>
      )}
    </div>
  );
}
