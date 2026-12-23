import { useIsMobile } from "@/hooks/useIsMobile";
import { Check, ChevronDown, MoreHorizontal, Plus, Search, X } from "lucide-react";
import {
  Fragment,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./dropdown-menu";
import Popover from "./popover";
import type { SelectOption } from "./select";
import { Sheet, SheetContent, SheetTitle } from "./sheet";

type Selection =
  | { multiple?: false; value: string | null; onValueChange: (value: string) => void }
  | {
      multiple: true;
      value: readonly string[];
      onValueChange: (values: string[]) => void;
      maxVisibleLines?: number;
      showAddButton?: boolean;
    };

/** 可搜索选择器；value 使用选项的稳定值，label 用于展示和搜索。 */
export type SearchableSelectProps = Selection & {
  label: string;
  options: readonly SelectOption[];
  placeholder?: ReactNode;
  title?: string;
  footer?: ReactNode;
  emptyMessage?: string;
  feedback?: ReactNode;
  /** 按输入文本生成创建预览；确认后通过 onValueChange 提交其 value。 */
  createOption?: (text: string) => SelectOption;
  renderOption?: (option: SelectOption, removable: boolean) => ReactNode;
  groupLabels?: { selected: string; available: string; matches: string };
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  anchorRef?: RefObject<HTMLDivElement | null>;
  className?: string;
};

/**
 * @param option 当前选项。
 * @param removable 是否展示移除图标。
 * @returns 默认纯文本选项。
 */
function optionText(option: SelectOption, removable: boolean): ReactNode {
  return (
    <>
      <span className="min-w-0 truncate">{option.label}</span>
      {removable && <X aria-hidden="true" className="size-3 shrink-0" />}
    </>
  );
}

/** 按实际按钮宽度排布收起态，仅为本行需要的操作预留位置。 */
function useVisibleCount(
  anchor: RefObject<HTMLDivElement | null>,
  values: readonly string[] | null,
  maxLines: number,
  showAdd: boolean,
): number {
  const [count, setCount] = useState(Infinity);
  useLayoutEffect(() => {
    const root = anchor.current;
    if (!root || !values?.length) return;
    const more = root.querySelector<HTMLButtonElement>(":scope > [data-picker-more]");
    const add = root.querySelector<HTMLButtonElement>(":scope > [data-picker-add]");
    const chips = Array.from(
      root.querySelectorAll<HTMLButtonElement>(":scope > .picker-chip-trigger"),
    );
    /** 所有项恰好放得下时，尾部无需保留省略号。 */
    function measure(): void {
      if (!root) return;
      const style = getComputedStyle(root);
      const width =
        root.getBoundingClientRect().width -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight) -
        parseFloat(style.borderLeftWidth) -
        parseFloat(style.borderRightWidth);
      const gap = parseFloat(style.columnGap) || 0;
      const moreWidth = more?.getBoundingClientRect().width ?? 0;
      const addWidth = add?.getBoundingClientRect().width ?? 0;
      const limit = Math.max(1, Math.floor(maxLines));
      type Row = { line: number; used: number };
      /**
       * @returns 追加一项后的行号和已占宽度。
       */
      function place(row: Row, size: number): Row {
        const used = row.used ? row.used + gap + size : size;
        return row.used && used > width
          ? { line: row.line + 1, used: size }
          : { line: row.line, used };
      }
      let row: Row = { line: 1, used: 0 };
      let visible = 0;
      for (const [index, chip] of chips.entries()) {
        row = place(row, chip.getBoundingClientRect().width);
        if (row.line > limit) break;
        let tail = index === chips.length - 1 ? row : place(row, moreWidth);
        if (showAdd) tail = place(tail, addWidth);
        if (tail.line <= limit) visible = index + 1;
      }
      setCount(visible);
    }
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [root, more, add, ...chips]) if (element) observer.observe(element);
    return () => observer.disconnect();
  }, [anchor, values, maxLines, showAdd]);
  return count;
}

/**
 * 桌面在锚点打开选择面板，手机使用底部抽屉。单选确认即关闭，多选可连续切换。
 * @param props 候选项、受控值及可选的渲染与创建方式。
 * @returns 可搜索的单选或多选控件。
 */
export function SearchableSelect(props: SearchableSelectProps): ReactElement {
  const { label, options, multiple, renderOption = optionText } = props;
  const mobile = useIsMobile();
  const [localOpen, setLocalOpen] = useState(false);
  const open = props.open ?? localOpen;
  const localAnchor = useRef<HTMLDivElement>(null);
  const anchor = props.anchorRef ?? localAnchor;
  const maxLines = multiple ? (props.maxVisibleLines ?? 1) : 1;
  const showAdd = multiple === true && props.showAddButton !== false;
  const visibleCount = useVisibleCount(
    anchor,
    multiple && !open ? props.value : null,
    maxLines,
    showAdd,
  );
  const input = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [strip, setStrip] = useState<HTMLDivElement | null>(null);
  const [editCount, setEditCount] = useState(4);
  // 保留本次编辑涉及的临时选项，异步目录返回后优先使用目录中的名称。
  const [sessionOptions, setSessionOptions] = useState<SelectOption[]>([]);
  const byValue = new Map(options.map((option) => [option.value, option]));
  for (const option of sessionOptions)
    if (!byValue.has(option.value)) byValue.set(option.value, option);
  const values = multiple ? props.value : props.value === null ? [] : [props.value];
  const selected = values.map((value) => byValue.get(value) ?? { value, label: value });
  for (const option of selected) if (!byValue.has(option.value)) byValue.set(option.value, option);

  useLayoutEffect(() => {
    if (!open || !multiple || !strip?.isConnected || !values.length) return;
    const total = values.length;
    const style = getComputedStyle(strip);
    /** 窄面板优先折叠更多选项，为名称、移除图标和输入框各留一段宽度。 */
    function fit(width: number): void {
      if (width <= 0) return;
      const gap = parseFloat(style.columnGap);
      const inputWidth = mobile ? 0 : 6 * parseFloat(style.fontSize);
      const available = width - (mobile ? 0 : inputWidth + gap);
      const minChip = 70;
      if (total <= 4 && total * (minChip + gap) - gap <= available) {
        setEditCount(total);
        return;
      }
      const moreWidth = window.matchMedia("(pointer: coarse)").matches ? 44 : 24;
      setEditCount(
        Math.max(0, Math.min(3, total - 1, Math.floor((available - moreWidth) / (minChip + gap)))),
      );
    }
    fit(strip.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
    const observer = new ResizeObserver(([entry]) => fit(entry.contentRect.width));
    observer.observe(strip);
    return () => observer.disconnect();
  }, [open, multiple, mobile, values.length, strip]);

  /**
   * @param next 是否打开。
   * @returns 无返回值。
   */
  function changeOpen(next: boolean): void {
    if (next) setSessionOptions(selected);
    setLocalOpen(next);
    props.onOpenChange?.(next);
  }

  /**
   * @param option 用户选择的已有项或新建项。
   * @returns 无返回值。
   */
  function choose(option: SelectOption): void {
    if (option.disabled) return;
    if (!options.some((item) => item.value === option.value)) {
      setSessionOptions((previous) =>
        previous.some((item) => item.value === option.value) ? previous : [...previous, option],
      );
    }
    if (multiple) {
      props.onValueChange(
        values.includes(option.value)
          ? values.filter((value) => value !== option.value)
          : [...values, option.value],
      );
    } else {
      props.onValueChange(option.value);
      changeOpen(false);
    }
  }

  /**
   * @param option 已选项。
   * @returns 无返回值。
   */
  function clickChip(option: SelectOption): void {
    if (!open) {
      changeOpen(true);
      return;
    }
    (mobile ? body.current : input.current)?.focus({ preventScroll: true });
    choose(option);
  }

  /**
   * @param option 一行中可见的选项。
   * @returns 可编辑或移除的按钮。
   */
  function chip(option: SelectOption, hidden = false): ReactElement {
    return (
      <button
        key={option.value}
        type="button"
        data-overflow-hidden={hidden || undefined}
        className={cn(
          "picker-chip-trigger",
          !props.renderOption && "gap-1 bg-[var(--control-inset)] px-2 text-xs",
        )}
        disabled={open && option.disabled}
        aria-label={open ? `取消选中 ${option.label}` : option.label}
        aria-haspopup={open ? undefined : "dialog"}
        onClick={() => clickChip(option)}
      >
        {renderOption(option, open && !option.disabled)}
      </button>
    );
  }

  const editVisible = Math.min(editCount, selected.length > 4 ? 3 : selected.length);
  const folded = open && editVisible < selected.length;
  const tailStart = selected.length - Math.max(0, editVisible - 1);
  const hidden = !multiple
    ? []
    : open
      ? folded
        ? selected.slice(Math.min(1, editVisible), tailStart)
        : []
      : selected.slice(visibleCount);
  const overflowMenu = (hidden.length > 0 || (!open && selected.length > 1)) && (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            data-picker-more=""
            data-overflow-hidden={!hidden.length || undefined}
            aria-label={`展开隐藏${label}`}
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-compact text-text-muted tool-feedback focus-visible:outline-2 focus-visible:outline-focus-ring pointer-coarse:size-11"
          >
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </button>
        }
      />
      <DropdownMenuContent align="start" aria-label={`隐藏${label}`}>
        {hidden.map((option) => (
          <DropdownMenuItem
            key={option.value}
            disabled={open && option.disabled}
            aria-label={open ? `取消选中 ${option.label}` : option.label}
            onClick={() => clickChip(option)}
          >
            {renderOption(option, open && !option.disabled)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const firstIsTrigger = multiple && !showAdd && selected.length > 0;
  const chips = !multiple ? null : !open ? (
    <>
      {selected.map((option, index) =>
        firstIsTrigger && index === 0 ? null : chip(option, index >= visibleCount),
      )}
      {overflowMenu}
    </>
  ) : !folded ? (
    selected.map((option) => chip(option))
  ) : (
    <>
      {editVisible > 0 && chip(selected[0])}
      {overflowMenu}
      {selected.slice(tailStart).map((option) => chip(option))}
    </>
  );
  const editColumns: string[] = Array(editVisible).fill("minmax(0, max-content)");
  if (folded) editColumns.splice(Math.min(1, editVisible), 0, "max-content");
  if (!mobile) editColumns.push("minmax(min(6em, 100%), 1fr)");
  const trigger = firstIsTrigger ? (
    <button
      type="button"
      className={cn(
        "picker-chip-trigger",
        !props.renderOption && "bg-[var(--control-inset)] px-2 text-xs",
      )}
      data-overflow-hidden={(!open && visibleCount === 0) || undefined}
      aria-label={selected[0].label}
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={mobile ? () => changeOpen(true) : undefined}
    >
      {renderOption(selected[0], false)}
    </button>
  ) : (
    <button
      type="button"
      data-picker-add={multiple || undefined}
      aria-label={multiple ? `添加${label}` : label}
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={mobile ? () => changeOpen(true) : undefined}
      className={cn(
        "inline-flex min-h-6 min-w-6 items-center justify-center gap-1 rounded-compact px-1 tool-feedback focus-visible:outline-2 focus-visible:outline-focus-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11",
        multiple
          ? "shrink-0 text-xs text-text-muted"
          : "nubbi-input min-h-9 w-full justify-between border px-3 text-sm",
      )}
    >
      {multiple ? (
        !values.length && props.placeholder ? (
          props.placeholder
        ) : (
          <>
            <Plus aria-hidden="true" className="size-3.5" />
            {!values.length && `添加${label}`}
          </>
        )
      ) : (
        <>
          <span className="truncate">{selected[0]?.label ?? props.placeholder ?? "请选择"}</span>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
        </>
      )}
    </button>
  );
  const panel = open && (
    <div
      ref={body}
      tabIndex={mobile ? -1 : undefined}
      className={cn(
        "flex min-h-0 flex-col",
        mobile ? "h-full outline-none" : "max-h-[min(20rem,var(--popover-available-height,48dvh))]",
      )}
    >
      <OptionList
        options={[...byValue.values()]}
        selected={selected}
        multiple={!!multiple}
        mobile={mobile}
        chips={chips}
        inputRef={input}
        stripRef={setStrip}
        columns={editColumns.join(" ")}
        settings={props}
        choose={choose}
      />
    </div>
  );

  const summary = multiple && !open && selected.length > 0;
  return (
    <div
      ref={anchor}
      data-chip-trigger={firstIsTrigger || undefined}
      data-single-line={(summary && maxLines === 1 && selected.length > 1) || undefined}
      className={cn(
        "searchable-select flex min-w-0 max-w-full items-center gap-1.5",
        summary && "picker-summary relative flex-wrap",
        summary || !multiple || (open && !mobile) ? "w-full" : "w-fit",
        props.className,
      )}
    >
      {!firstIsTrigger && (mobile || !open) && chips}
      {mobile ? (
        <>
          {trigger}
          <Sheet open={open} onOpenChange={changeOpen}>
            <SheetContent
              showClose
              className="searchable-select h-[min(28rem,70dvh)]"
              header={<SheetTitle>{props.title ?? label}</SheetTitle>}
            >
              {panel}
            </SheetContent>
          </Sheet>
        </>
      ) : (
        <Popover
          anchorGroup={anchor}
          open={open}
          onOpen={() => changeOpen(true)}
          onClose={() => changeOpen(false)}
          offset={multiple ? ({ anchor: rect }) => -rect.height : 6}
          matchTriggerWidth
          initialFocus={input}
          trigger={trigger}
          className="searchable-select max-w-[min(28rem,var(--available-width))] overflow-hidden p-0"
        >
          {panel}
        </Popover>
      )}
      {firstIsTrigger && !open && chips}
    </div>
  );
}

type ListProps = {
  settings: Pick<
    SearchableSelectProps,
    | "label"
    | "footer"
    | "feedback"
    | "emptyMessage"
    | "createOption"
    | "groupLabels"
    | "renderOption"
  >;
  options: SelectOption[];
  selected: SelectOption[];
  multiple: boolean;
  mobile: boolean;
  chips: ReactNode;
  inputRef: RefObject<HTMLInputElement | null>;
  stripRef: (node: HTMLDivElement | null) => void;
  columns: string;
  choose: (option: SelectOption) => void;
};

/**
 * @param props 面板配置、选项与选择回调。
 * @returns 搜索框、候选区与固定页脚。
 */
function OptionList({
  settings,
  options,
  selected,
  multiple,
  mobile,
  chips,
  inputRef,
  stripRef,
  columns,
  choose,
}: ListProps): ReactElement {
  const { label, groupLabels, renderOption = optionText } = settings;
  const [query, setQuery] = useState("");
  const [highlight, setHighlight] = useState<string | null>(
    multiple ? null : (selected[0]?.value ?? null),
  );
  const [keyboardHighlight, setKeyboardHighlight] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const text = query.trim();
  const selectedValues = new Set(selected.map((option) => option.value));
  const grouped = multiple && groupLabels && !mobile && !text;
  const matches = grouped
    ? [...selected, ...options.filter((option) => !selectedValues.has(option.value))]
    : options.filter((option) => option.label.toLowerCase().includes(text.toLowerCase()));
  if (text) matches.sort((a, b) => Number(b.label === text) - Number(a.label === text));
  const preview =
    text && !matches.some((option) => option.label === text)
      ? settings.createOption?.(text)
      : undefined;
  const create =
    preview && !options.some((option) => option.value === preview.value) ? preview : undefined;
  const rows = create ? [...matches, create] : matches;
  const enabled = rows.filter((option) => !option.disabled);
  const active = enabled.find((option) => option.value === highlight) ?? enabled[0];
  const searchLabel = settings.createOption ? `搜索或添加${label}` : `搜索${label}`;

  /**
   * @param option 用户确认的候选项。
   * @returns 无返回值。
   */
  function select(option: SelectOption): void {
    if (option === create) setQuery("");
    setHighlight(option.value);
    choose(option);
  }

  /**
   * @param event 搜索框键盘事件。
   * @returns 无返回值。
   */
  function navigate(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) {
      if (event.key === "Escape") event.stopPropagation();
      return;
    }
    if (!active) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (!event.repeat) select(active);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const index = enabled.indexOf(active);
      const next =
        enabled[(index + (event.key === "ArrowDown" ? 1 : -1) + enabled.length) % enabled.length];
      setHighlight(next.value);
      setKeyboardHighlight(true);
      const container = list.current;
      const row = document.getElementById(id + "-" + rows.indexOf(next))?.getBoundingClientRect();
      if (container && row) {
        const bounds = container.getBoundingClientRect();
        if (row.bottom > bounds.bottom) container.scrollTop += row.bottom - bounds.bottom;
        else if (row.top < bounds.top) container.scrollTop += row.top - bounds.top;
      }
    }
  }

  const input = (
    <input
      ref={inputRef}
      role="combobox"
      aria-expanded="true"
      aria-controls={id}
      aria-autocomplete="list"
      aria-activedescendant={active ? id + "-" + rows.indexOf(active) : undefined}
      aria-label={searchLabel}
      placeholder={!mobile && multiple && settings.createOption ? `输入${label}名…` : searchLabel}
      value={query}
      onChange={(event) => {
        setQuery(event.target.value);
        setHighlight(null);
        setKeyboardHighlight(false);
        if (list.current) list.current.scrollTop = 0;
      }}
      onKeyDown={navigate}
      className="flex-1 bg-transparent text-sm text-text-primary outline-none placeholder:text-[var(--picker-secondary)]"
    />
  );
  return (
    <>
      {mobile || !multiple ? (
        <>
          <label className="picker-search mx-2 mt-2 flex shrink-0 items-center gap-2 rounded-compact bg-[var(--control-inset)] px-2 py-1.5">
            <Search aria-hidden="true" className="size-4 shrink-0 text-text-muted" />
            {input}
          </label>
          {multiple && selected.length > 0 && (
            <div
              ref={stripRef}
              style={{ gridTemplateColumns: columns }}
              className="mx-2 mt-1 grid min-w-0 shrink-0 items-center gap-1.5"
            >
              {chips}
            </div>
          )}
        </>
      ) : (
        <div
          ref={stripRef}
          style={{ gridTemplateColumns: columns }}
          className="picker-entry"
          onClick={(event) => {
            if (event.target === event.currentTarget)
              inputRef.current?.focus({ preventScroll: true });
          }}
        >
          {chips}
          {input}
        </div>
      )}
      <div
        ref={list}
        id={id}
        role="listbox"
        aria-label={label}
        aria-multiselectable={multiple || undefined}
        onMouseDown={(event) => {
          if (event.button === 0) event.preventDefault();
        }}
        className="min-h-0 space-y-0.5 overflow-y-auto overscroll-contain p-1.5 [overflow-anchor:none]"
      >
        {rows.map((option, index) => {
          const chosen = selectedValues.has(option.value);
          let heading: string | undefined;
          if (grouped && index === 0 && selected.length) heading = groupLabels.selected;
          else if (grouped && index === selected.length) heading = groupLabels.available;
          else if (!mobile && text && index === 0 && option !== create)
            heading = groupLabels?.matches;
          return (
            <Fragment key={option.value}>
              {heading && (
                <div className="picker-heading" role="presentation">
                  {heading}
                </div>
              )}
              <button
                type="button"
                role="option"
                id={id + "-" + index}
                tabIndex={-1}
                disabled={option.disabled}
                aria-selected={chosen}
                onClick={() => select(option)}
                onPointerMove={() => {
                  if (!option.disabled) setHighlight(option.value);
                  setKeyboardHighlight(false);
                }}
                data-keyboard-focus={keyboardHighlight && active === option}
                data-query-match={!mobile && !!text && !keyboardHighlight && active === option}
                className="picker-option min-h-8 gap-1.5 text-sm text-text-muted disabled:opacity-50 max-md:min-h-11 pointer-coarse:min-h-11"
              >
                {option === create && (
                  <>
                    <Plus aria-hidden="true" className="size-4 shrink-0" />
                    <span className="shrink-0">创建</span>
                  </>
                )}
                {renderOption(option, false)}
                {!multiple && chosen && (
                  <Check aria-hidden="true" className="ml-auto size-4 shrink-0" />
                )}
              </button>
            </Fragment>
          );
        })}
      </div>
      {settings.feedback}
      {!rows.length && !settings.feedback && (
        <p role="status" className="px-3 pb-3 text-sm text-text-muted">
          {settings.emptyMessage ?? "暂无匹配选项"}
        </p>
      )}
      {settings.footer && (
        <footer className="shrink-0 border-t border-border-row bg-surface-subtle px-3.5 py-2 text-xs text-[var(--picker-secondary)]">
          {settings.footer}
        </footer>
      )}
    </>
  );
}
