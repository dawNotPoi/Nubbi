import { getTagStyle } from "@/lib/note/tag-style";
import Popover from "@/components/ui/popover";
import clsx from "clsx";
import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";

type SelectOption = {
  value: string;
  label?: string;
  className: string;
};

const createOption = (value: string): SelectOption => ({
  value,
  label: value,
  className: getTagStyle(value),
});

const mergeDisplayOptions = (
  defaultOptions: SelectOption[],
  selectedValues: string[],
): SelectOption[] => {
  const map = new Map(defaultOptions.map((option) => [option.value, option]));
  selectedValues.forEach((item) => {
    if (!map.has(item)) {
      map.set(item, {
        value: item,
        label: item,
        className: getTagStyle(item),
      });
    }
  });
  return Array.from(map.values());
};

/** 使用相同的排版与色组呈现笔记标签，仅已选项带有移除操作。 */
function OptionTag({
  option,
  removable,
  onRemove,
}: {
  option: SelectOption;
  removable?: boolean;
  onRemove?: () => void;
}) {
  return (
    <span
      className={clsx(
        "inline-flex min-h-6 min-w-0 max-w-full items-center rounded-compact pl-2 text-[13px] leading-[18px] font-medium",
        removable ? "gap-0.5 pr-0.5" : "pr-2",
        option.className,
      )}
    >
      <span className="truncate" title={option.value}>{option.label ?? option.value}</span>
      {removable ? (
        <button
          type="button"
          aria-label={`移除标签 ${option.value}`}
          onClick={(event) => {
            event.stopPropagation();
            onRemove?.();
          }}
          className="grid size-5 shrink-0 place-items-center rounded-compact tool-feedback focus-visible:outline-2 focus-visible:outline-focus-ring pointer-coarse:size-11"
        >
          <X className="size-3" />
        </button>
      ) : null}
    </span>
  );
}

/**
 * 为笔记标签提供多选、新建和删除操作，调用方始终传入标签数组。
 * @param props 标签值、候选项和更新动作。
 * @returns 笔记标签选择器。
 */
export function Select({
  value: selectedValues,
  className,
  onChange,
  options = [],
  placeholder = "Empty",
  creatable = false,
  onDeleteOption,
  variant = "field",
}: {
  className?: string;
  value: string[];
  onChange: (value: string[]) => void;
  options?: string[];
  placeholder?: string;
  creatable?: boolean;
  onDeleteOption?: (value: string) => void;
  variant?: "field" | "inline";
}): ReactElement {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const optionsListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  const defaultOptions = useMemo(
    () => options.map((item) => createOption(item)),
    [options],
  );

  const displayOptions = useMemo(
    () => mergeDisplayOptions(defaultOptions, selectedValues),
    [defaultOptions, selectedValues],
  );

  const filteredOptions = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return displayOptions;
    return displayOptions.filter((option) => {
      const label = (option.label ?? option.value).toLowerCase();
      return (
        label.includes(keyword) || option.value.toLowerCase().includes(keyword)
      );
    });
  }, [displayOptions, query]);

  /** @returns 移除最后一个已选标签，无返回值。 */
  const removeLastValue = (): void => {
    if (!selectedValues.length) return;
    onChange(selectedValues.slice(0, -1));
  };

  /**
   * 切换标签选中状态，保留其他标签及其顺序。
   * @param nextValue 用户点击的标签。
   * @returns 无返回值。
   */
  const toggleValue = (nextValue: string): void => {
    const nextValues = selectedValues.includes(nextValue)
      ? selectedValues.filter((item) => item !== nextValue)
      : [...selectedValues, nextValue];
    onChange(nextValues);
  };

  const createValue = query.trim();
  const keyboardItemsCount =
    filteredOptions.length + (creatable && createValue ? 1 : 0);

  const lastIndex = Math.max(0, keyboardItemsCount - 1);
  if (highlightedIndex > lastIndex) setHighlightedIndex(lastIndex);

  useEffect(() => {
    if (!open) return;
    const highlightedElement = optionsListRef.current?.querySelector(
      "[data-highlighted='true']",
    );
    highlightedElement?.scrollIntoView({ block: "nearest" });
  }, [highlightedIndex, open]);

  /** @returns 添加非空且尚未选中的标签，并清空搜索，无返回值。 */
  const handleCreate = (): void => {
    if (!createValue) return;
    if (!selectedValues.includes(createValue)) {
      onChange([...selectedValues, createValue]);
    }
    setQuery("");
  };

  const isInline = variant === "inline";
  const triggerContent = (
    <div className={clsx("flex min-w-0 flex-wrap items-center gap-1.5", isInline ? "min-h-6" : "min-h-9")}>
      {selectedValues.map((item) => {
        const option = createOption(item);
        return (
          <OptionTag
            key={item}
            option={option}
            removable
            onRemove={() => {
              onChange(
                selectedValues.filter((valueItem) => valueItem !== item),
              );
            }}
          />
        );
      })}
      {open && (
        <input
          ref={inputRef}
          aria-label="搜索或添加标签"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setHighlightedIndex(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
            }
            if (
              (event.key === "Backspace" || event.key === "Delete") &&
              !query &&
              selectedValues.length
            ) {
              event.preventDefault();
              removeLastValue();
              return;
            }
            if (event.key === "ArrowDown") {
              event.preventDefault();
              if (!keyboardItemsCount) return;
              setHighlightedIndex((current) =>
                current >= keyboardItemsCount - 1 ? 0 : current + 1,
              );
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              if (!keyboardItemsCount) return;
              setHighlightedIndex((current) =>
                current <= 0 ? keyboardItemsCount - 1 : current - 1,
              );
            }
            if (event.key === "Enter") {
              event.preventDefault();
              if (!keyboardItemsCount) return;
              if (highlightedIndex < filteredOptions.length) {
                toggleValue(filteredOptions[highlightedIndex].value);
                return;
              }
              if (creatable && createValue) {
                handleCreate();
              }
            }
          }}
          placeholder={selectedValues.length ? undefined : placeholder}
          className={clsx(
            "min-w-16 flex-1 border-none bg-transparent text-sm text-text-primary outline-none placeholder:text-text-subtle",
            isInline ? "py-0.5" : "py-1",
          )}
        />
      )}
      {!open && !selectedValues.length && (
        <span className="text-sm text-text-subtle">{placeholder}</span>
      )}
    </div>
  );

  return (
    <Popover
      open={open}
      onClickOutside={() => setOpen(false)}
      offset={8}
      className="p-0"
      style={{
        width: "min(320px, calc(100vw - 24px))",
        minWidth: 220,
        maxHeight: "var(--popover-available-height)",
      }}
      trigger={
        <div
          onClick={() => {
            if (open) return;
            setQuery("");
            setHighlightedIndex(0);
            setOpen(true);
          }}
          className={clsx(
            "max-w-full rounded-control focus-visible:outline-2 focus-visible:outline-focus-ring",
            isInline ? "w-fit" : "w-full border px-2 py-1.5",
            !isInline && (open ? "border-border-button bg-surface" : "border-transparent tool-feedback"),
            className,
          )}
        >
          {triggerContent}
        </div>
      }
    >
      <div className="flex max-h-[var(--popover-available-height)] w-full flex-col p-2">
        {selectedValues.length > 0 ? (
          <div className="mb-2 flex shrink-0 justify-end">
            <button
              type="button"
              onClick={() => {
                onChange([]);
                setOpen(false);
              }}
              className="rounded-compact px-2 py-1 text-xs text-text-muted tool-feedback"
            >
              移除全部已选标签
            </button>
          </div>
        ) : null}
        <div
          ref={optionsListRef}
          className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1"
        >
          {filteredOptions.length ? (
            filteredOptions.map((option, index) => {
              return (
                <div
                  key={option.value}
                  data-highlighted={highlightedIndex === index}
                  onMouseEnter={() => {
                    setHighlightedIndex(index);
                  }}
                  className={clsx(
                    "row-feedback group flex items-center gap-1 rounded-compact text-sm text-text-primary",
                    highlightedIndex === index && "bg-control-focus",
                  )}
                >
                  <button
                    type="button"
                    aria-pressed={selectedValues.includes(option.value)}
                    onClick={() => toggleValue(option.value)}
                    className="flex min-h-8 min-w-0 flex-1 items-center rounded-compact px-2 py-1 text-left focus-visible:outline-2 focus-visible:outline-focus-ring pointer-coarse:min-h-11"
                  >
                    <OptionTag option={option} />
                  </button>
                  {onDeleteOption ? (
                    <button
                      type="button"
                      aria-label={`删除标签 ${option.value}`}
                      onClick={() => onDeleteOption(option.value)}
                      className="grid size-7 shrink-0 place-items-center rounded-compact text-text-muted tool-feedback pointer-fine:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:size-11"
                    >
                      <X className="size-3.5" />
                    </button>
                  ) : null}
                </div>
              );
            })
          ) : (
            <div className="rounded-compact px-3 py-4 text-sm text-text-muted">
              暂无匹配标签
            </div>
          )}
        </div>

        {creatable && createValue ? (
          <div className="mt-3 shrink-0 border-t border-border-row pt-3">
            <button
              type="button"
              data-highlighted={highlightedIndex === filteredOptions.length}
              onClick={handleCreate}
              onMouseEnter={() => {
                setHighlightedIndex(filteredOptions.length);
              }}
              className={clsx(
                "flex w-full items-center gap-2 rounded-compact px-2 py-2 text-left text-sm text-text-primary transition row-feedback",
                highlightedIndex === filteredOptions.length && "bg-control-focus",
              )}
            >
              <span className="shrink-0 text-text-muted">新建标签</span>
              <OptionTag option={createOption(createValue)} />
            </button>
          </div>
        ) : null}
      </div>
    </Popover>
  );
}
