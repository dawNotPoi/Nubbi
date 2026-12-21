import type { Editor, Range } from "@tiptap/core";
import type { SuggestionKeyDownProps } from "@tiptap/suggestion";
import clsx from "clsx";
import { Fragment, forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { SuggestionItem } from "./suggestions";

/** 斜杠菜单的候选命令和选中命令后的执行入口。 */
export interface SuggestionListProps {
  items: SuggestionItem[];
  editor: Editor;
  range: Range;
  query: string;
}

/** 向编辑器暴露命令列表的键盘导航能力。 */
export interface SuggestionListRef {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

/** 展示过滤后的命令，并将方向键和回车处理交给当前列表。 */
const SuggestionList = forwardRef<SuggestionListRef, SuggestionListProps>((props, ref) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const selectedItemRef = useRef<HTMLDivElement | null>(null);
  // 当建议列表更新时（例如用户输入了更多字符），重置选中项到第一个
  useEffect(() => {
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

  if (!props.items || props.items.length === 0) {
    if (!props.query?.trim()) return null;

    return <div className="bg-surface px-3 py-2 text-sm text-text-muted">没有匹配的命令</div>;
  }

  return (
    <div
      className="dn-editor__slash-command-menu flex flex-col gap-1 bg-surface p-1"
      role="listbox"
      aria-label="斜杠命令"
      onPointerDown={(event) => event.preventDefault()}
      onMouseDown={(event) => event.preventDefault()}
    >
      {props.items.map((item, index: number) => (
        <Fragment key={item.title}>
          {item.group !== props.items[index - 1]?.group && (
            <div className="px-2 pt-1.5 text-xs text-text-subtle" role="presentation">
              {item.group}
            </div>
          )}
          <div
            role="option"
            aria-selected={selectedIndex === index}
            onMouseEnter={() => setSelectedIndex(index)}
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
