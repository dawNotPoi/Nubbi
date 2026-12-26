import type { Editor, Range } from "@tiptap/core";
import type { SuggestionKeyDownProps } from "@tiptap/suggestion";
import clsx from "clsx";
import {
  Fragment,
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { SuggestionItem } from "./suggestions";

/** 命令和文章共用候选列表，异步查询没有结果时仅展示状态。 */
export interface SuggestionListProps {
  label: string;
  message?: string;
  items: SuggestionItem[];
  editor: Editor;
  range: Range;
  query: string;
}

/** 向编辑器暴露命令列表的键盘导航能力。 */
export interface SuggestionListRef {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

/**
 * 展示命令或文章，将方向键和回车交给当前列表。
 * @param props 候选内容、匹配范围和加载反馈。
 * @param ref 供编辑器转发键盘事件的引用。
 * @returns 可选择的候选列表或查询状态。
 */
const SuggestionList = forwardRef<SuggestionListRef, SuggestionListProps>((props, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedItemRef = useRef<HTMLDivElement | null>(null);
  // 在绘制新结果前重置位置，避免快速确认时沿用上一批的下标。
  useLayoutEffect(() => {
    setSelectedIndex(0);
  }, [props.items]);

  // 列表可滚动时,保证键盘切换的选中项始终可见
  useEffect(() => {
    selectedItemRef.current?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex, props.items]);

  // --- 命令选择和执行 ---
  /**
   * 执行对应命令，忽略过滤后已经失效的索引。
   * @param index 当前候选在列表中的位置。
   * @returns 无返回值。
   */
  const selectItem = (index: number) => {
    const item = props.items[index];
    if (item) {
      item.command(props);
    }
  };

  // --- 键盘事件处理函数 ---
  /** 向上移动候选焦点，并在列表首尾循环。 */
  const upHandler = () => {
    if (props.items.length === 0) return;
    setSelectedIndex((prevIndex) => (prevIndex + props.items.length - 1) % props.items.length);
  };

  /** 向下移动候选焦点，并在列表首尾循环。 */
  const downHandler = () => {
    if (props.items.length === 0) return;
    setSelectedIndex((prevIndex) => (prevIndex + 1) % props.items.length);
  };

  /** 确认当前高亮的命令。 */
  const enterHandler = () => {
    selectItem(selectedIndex);
  };

  // 使用 useImperativeHandle 将键盘处理函数暴露给 Tiptap 渲染器
  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }: SuggestionKeyDownProps) => {
      if (!props.items.length || event.isComposing || event.keyCode === 229) return false;
      if (event.key === "ArrowUp") {
        upHandler();
        return true;
      }

      if (event.key === "ArrowDown") {
        downHandler();
        return true;
      }

      if (event.key === "Enter") {
        enterHandler();
        return true;
      }

      return false;
    },
  }));

  if (!props.items.length) {
    if (!props.message && !props.query?.trim()) return null;
    return (
      <div role="status" className="bg-surface px-3 py-2 text-sm text-text-muted">
        {props.message ?? "没有匹配的命令"}
      </div>
    );
  }

  return (
    <div
      className="dn-editor__slash-command-menu flex flex-col gap-1 bg-surface p-1"
      role="listbox"
      aria-label={props.label}
      onPointerDown={(event) => event.preventDefault()}
      onMouseDown={(event) => event.preventDefault()}
    >
      {props.items.map((item, index: number) => (
        <Fragment key={item.id ?? item.title}>
          {item.group !== props.items[index - 1]?.group && (
            <div className="px-2 pt-1.5 text-xs text-text-subtle" role="presentation">
              {item.group}
            </div>
          )}
          <div
            role="option"
            title={item.title}
            aria-selected={selectedIndex === index}
            onPointerMove={(event) => {
              // 弹层在静止指针下出现时不改变键盘首选项，触屏滚动也不改变高亮。
              if (event.pointerType === "mouse") setSelectedIndex(index);
            }}
            ref={selectedIndex === index ? selectedItemRef : undefined}
            className={clsx(
              "row-feedback flex h-10 shrink-0 cursor-pointer items-center gap-2 overflow-hidden rounded-compact px-2 transition-colors",
              selectedIndex === index && "bg-control-focus",
            )}
            onClick={() => selectItem(index)}
          >
            <div className="flex size-7 shrink-0 items-center justify-center rounded-control border border-border-row bg-surface text-text-muted">
              {item.icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium leading-[18px] text-text-primary">
                {item.title}
              </div>
            </div>
          </div>
        </Fragment>
      ))}
    </div>
  );
});

export default SuggestionList;
