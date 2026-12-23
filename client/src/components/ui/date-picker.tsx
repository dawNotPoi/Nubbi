import dayjs, { type Dayjs } from "dayjs";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Clock3 } from "lucide-react";
import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type RefObject,
} from "react";
import { useIsMobile } from "@/hooks/useIsMobile";
import { Button } from "./button";
import { Popover } from "./popover";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "./sheet";
import "./date-picker.css";

const DATE_FORMAT = "YYYY-MM-DD";
const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

/** 日期值为本地 YYYY-MM-DD，带时间时为 YYYY-MM-DDTHH:mm。 */
export interface DatePickerProps {
  id?: string;
  name?: string;
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  minDate?: string;
  disabled?: boolean;
  withTime?: boolean;
  compact?: boolean;
  clearable?: boolean;
  /** 业务标记仅参与展示及辅助文本，不参与日期过滤。 */
  dayNotes?: ReadonlyMap<string, string>;
  /** 允许画板或回放界面指定参考日期，默认使用本地今天。 */
  today?: string;
  portalContainer?: HTMLElement | null;
}

type CalendarProps = DatePickerProps & {
  reference: string;
  initialFocus: RefObject<HTMLButtonElement | null>;
  close: () => void;
};

/** 在面板中暂存日期与时刻；纯日期立即选定，日期时间在确认时提交。 */
function CalendarPanel({
  value,
  minDate,
  withTime,
  reference,
  dayNotes,
  clearable,
  initialFocus,
  onChange,
  close,
}: CalendarProps): ReactElement {
  const initial = value?.slice(0, 10) || reference;
  const [selected, setSelected] = useState(value?.slice(0, 10) || null);
  const [cursor, setCursor] = useState(() =>
    dayjs(minDate && initial < minDate ? minDate : initial),
  );
  const [time, setTime] = useState(value?.slice(11, 16) || "00:00");
  const [monthView, setMonthView] = useState(false);
  const restoreFocus = useRef(false);
  const month = cursor.startOf("month");
  const lowerBound = minDate ? dayjs(minDate) : undefined;
  const period = monthView ? "year" : "month";
  const previous = cursor.subtract(1, period);
  const first = (month.day() + 6) % 7;
  const weeks = Math.ceil((first + month.daysInMonth()) / 7);

  useLayoutEffect(() => {
    if (restoreFocus.current) {
      initialFocus.current?.focus({ preventScroll: true });
      restoreFocus.current = false;
    }
  }, [cursor, monthView, initialFocus]);

  /** 切换月份或键盘跨日时，焦点始终落在可选日期上。 */
  function moveCursor(next: Dayjs): void {
    setCursor(lowerBound && next.isBefore(lowerBound, "day") ? lowerBound : next);
  }
  /** 先关闭浮层，再把当前本地值交还调用方。 */
  function commit(next: string | null): void {
    close();
    onChange(next);
  }
  /** 月历的「今天」与点选日号共用同一写回规则。 */
  function choose(key: string): void {
    if (!withTime) {
      commit(key);
      return;
    }
    setSelected(key);
    setCursor(dayjs(key));
    setMonthView(false);
  }
  /** 跨月移动键盘焦点，回车和空格仍由原生按钮选择。 */
  function navigate(event: KeyboardEvent<HTMLButtonElement>, day: Dayjs): void {
    const weekday = (day.day() + 6) % 7;
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -weekday,
      End: 6 - weekday,
    };
    let next: Dayjs;
    if (typeof offsets[event.key] === "number") next = day.add(offsets[event.key], "day");
    else if (event.key === "PageUp" || event.key === "PageDown")
      next = day.add(event.key === "PageUp" ? -1 : 1, "month");
    else return;
    event.preventDefault();
    restoreFocus.current = true;
    moveCursor(next);
  }

  return (
    <div className="nubbi-calendar">
      <div className="nubbi-calendar-head">
        <button
          type="button"
          className="nubbi-calendar-caption"
          aria-label={monthView ? "返回日期" : "选择年月"}
          aria-expanded={monthView}
          onClick={() => setMonthView(!monthView)}
        >
          {month.format(monthView ? "YYYY 年" : "YYYY 年 M 月")}
          <ChevronDown size={14} aria-hidden="true" />
        </button>
        <div className="nubbi-calendar-nav">
          <button
            type="button"
            aria-label={monthView ? "上一年" : "上个月"}
            disabled={lowerBound && previous.endOf(period).isBefore(lowerBound, "day")}
            onClick={() => moveCursor(previous)}
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            aria-label={monthView ? "下一年" : "下个月"}
            onClick={() => moveCursor(cursor.add(1, period))}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      {monthView ? (
        <div className="nubbi-calendar-months" role="group" aria-label="选择月份">
          {Array.from({ length: 12 }, (_, i) => (
            <button
              key={i}
              type="button"
              disabled={lowerBound && month.month(i).endOf("month").isBefore(lowerBound, "day")}
              aria-pressed={i === month.month()}
              onClick={() => {
                restoreFocus.current = true;
                moveCursor(month.month(i));
                setMonthView(false);
              }}
            >
              {i + 1} 月
            </button>
          ))}
        </div>
      ) : (
        <div
          className="nubbi-calendar-grid"
          role="group"
          aria-label={month.format("YYYY年M月")}
          style={{ gridTemplateRows: `22px repeat(${weeks}, minmax(0, 1fr))` }}
        >
          {WEEKDAYS.map((label) => (
            <span key={label} className="nubbi-weekday" aria-hidden="true">
              {label}
            </span>
          ))}
          {Array.from({ length: first }, (_, i) => (
            <span key={`empty-${i}`} aria-hidden="true" />
          ))}
          {Array.from({ length: month.daysInMonth() }, (_, i) => {
            const day = month.add(i, "day");
            const key = day.format(DATE_FORMAT);
            const focused = day.date() === cursor.date();
            const note = dayNotes?.get(key);
            return (
              <button
                key={key}
                type="button"
                className="nubbi-calendar-day"
                ref={focused ? initialFocus : undefined}
                aria-label={[
                  day.format("YYYY年M月D日"),
                  "星期" + WEEKDAYS[(day.day() + 6) % 7],
                  note,
                ]
                  .filter(Boolean)
                  .join("，")}
                disabled={Boolean(minDate && key < minDate)}
                aria-current={key === reference ? "date" : undefined}
                aria-pressed={key === selected}
                tabIndex={focused ? 0 : -1}
                onKeyDown={(event) => navigate(event, day)}
                onClick={() => choose(key)}
              >
                <span>
                  {i + 1}
                  {note && <i aria-hidden="true" />}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {withTime && (
        <label className="nubbi-calendar-time">
          <span>
            <Clock3 size={15} aria-hidden="true" />
            时间
          </span>
          <input
            type="time"
            aria-label="时间"
            value={time}
            required
            onChange={(event) => setTime(event.target.value)}
          />
        </label>
      )}
      <div className="nubbi-calendar-footer">
        {clearable && value && (
          <button type="button" onClick={() => commit(null)}>
            清除日期
          </button>
        )}
        <button
          type="button"
          className="nubbi-calendar-today"
          disabled={Boolean(minDate && reference < minDate)}
          onClick={() => choose(reference)}
        >
          今天
        </button>
        {withTime && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={!time || !selected}
            onClick={() => commit(selected + "T" + time)}
          >
            确定
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * 用站内浮层呈现同一个日期面板，兼容工具栏筛选和日期时间表单。
 * @param props 受控本地日期、可访问名称、显示形式与写回回调。
 * @returns 单个日期入口及桌面浮层或移动端底部面板。
 */
export function DatePicker(props: DatePickerProps): ReactElement {
  const { value, label, withTime, compact, id, name, portalContainer } = props;
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const initialFocus = useRef<HTMLButtonElement>(null);
  const reference = props.today ?? dayjs().format(DATE_FORMAT);
  const day = value ? dayjs(value) : null;
  const text = day?.format(
    compact && day.year() === dayjs(reference).year() ? "M月D日" : "YYYY年M月D日",
  );
  const toolbar = compact && !mobile;
  const triggerLabel = [label, text, withTime ? value?.slice(11, 16) : ""]
    .filter(Boolean)
    .join("，");
  const triggerContent = (
    <>
      <CalendarDays aria-hidden="true" />
      <span>{text || (compact ? "日期" : "选择日期")}</span>
      {withTime && value && <time>{value.slice(11, 16)}</time>}
      {(toolbar || !compact) && (
        <ChevronDown className="nubbi-date-chevron" data-indicator aria-hidden="true" />
      )}
    </>
  );
  const trigger = toolbar ? (
    <Button
      id={id}
      variant="filter"
      size="toolbar"
      disabled={props.disabled}
      data-filtered={Boolean(value)}
      aria-label={triggerLabel}
    >
      {triggerContent}
    </Button>
  ) : (
    <button
      type="button"
      id={id}
      disabled={props.disabled}
      className="nubbi-date-trigger"
      data-compact={compact || undefined}
      data-selected={Boolean(value)}
      aria-label={triggerLabel}
    >
      {triggerContent}
    </button>
  );
  const panel = open && (
    <CalendarPanel
      {...props}
      reference={reference}
      initialFocus={initialFocus}
      close={() => setOpen(false)}
    />
  );
  return (
    <>
      {name && <input type="hidden" name={name} value={value ?? ""} />}
      {mobile ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger render={trigger} />
          <SheetContent
            className="nubbi-date-sheet home-workspace"
            portalContainer={portalContainer}
            showClose
            initialFocus={initialFocus}
            header={<SheetTitle>{label}</SheetTitle>}
          >
            {panel}
          </SheetContent>
        </Sheet>
      ) : (
        <Popover
          trigger={trigger}
          portalContainer={portalContainer}
          ariaLabel={label}
          className="nubbi-date-popover home-workspace"
          initialFocus={initialFocus}
          open={open}
          onOpen={() => setOpen(true)}
          onClose={() => setOpen(false)}
        >
          {panel}
        </Popover>
      )}
    </>
  );
}
