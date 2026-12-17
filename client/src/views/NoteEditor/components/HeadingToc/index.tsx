import type { Editor } from "@tiptap/react";
import { ListTree } from "lucide-react";
import { type ReactElement, useCallback, useEffect, useRef, useState } from "react";
import { useHeadingNavigation } from "./useHeadingNavigation";

/**
 * 从编辑器标题生成目录并跟随滚动位置标记当前章节。
 * @param props 编辑器实例和现有布局模式。
 * @returns 可导航的标题目录，没有可用标题时为空。
 */
export default function HeadingToc({
  editor,
  isMobile,
}: {
  editor: Editor;
  isMobile: boolean;
}): ReactElement | null {
  const { headings, activeIndex, jumpToHeading } = useHeadingNavigation(editor);
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);

  const handleEnter = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    setOpen(true);
  }, []);

  const handleLeave = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => {
      if (!navRef.current?.querySelector(":focus-visible")) setOpen(false);
    }, 150);
  }, []);

  /** 复用同一次跳转，现有窄屏布局在选择后同时收起浮层。 */
  const handleHeadingClick = (index: number): void => {
    jumpToHeading(index);
    if (isMobile) setOpen(false);
  };

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  // 打开目录或阅读位置变化时，将当前标题滚入面板可视区。
  useEffect(() => {
    const activeElement = activeRef.current;
    const nav = navRef.current;
    if (!activeElement || !nav) return;

    const navRect = nav.getBoundingClientRect();
    const activeRect = activeElement.getBoundingClientRect();

    if (activeRect.top < navRect.top) {
      nav.scrollTop -= navRect.top - activeRect.top;
    } else if (activeRect.bottom > navRect.bottom) {
      nav.scrollTop += activeRect.bottom - navRect.bottom;
    }
  }, [activeIndex, open]);

  if (headings.length < 2) return null;

  return (
    <div className="pointer-events-none sticky top-4 z-40 h-0 md:top-40">
      <div
        className="note-outline pointer-events-auto absolute right-2"
        onFocus={isMobile ? undefined : handleEnter}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !open) return;
          event.preventDefault();
          if (isMobile) mobileTriggerRef.current?.focus();
          else if (navRef.current?.contains(event.target as Node)) {
            railRef.current?.querySelector<HTMLButtonElement>('[aria-current="location"]')?.focus();
          }
          setOpen(false);
        }}
        onMouseEnter={isMobile ? undefined : handleEnter}
        onMouseLeave={isMobile ? undefined : handleLeave}
      >
        <div className="relative flex items-start justify-end">
          <button
            ref={mobileTriggerRef}
            aria-expanded={open}
            aria-label={open ? "收起目录" : "展开目录"}
            className="flex size-11 items-center justify-center rounded-control border border-border-row bg-surface text-text-muted shadow-sm transition tool-feedback hover:text-text-primary focus-visible:outline-2 focus-visible:outline-focus-ring md:hidden"
            onClick={() => setOpen((current) => !current)}
            title={open ? "收起目录" : "展开目录"}
            type="button"
          >
            <ListTree className="size-[18px]" />
          </button>

          <div ref={railRef} className="note-outline__rail">
            {headings.map((heading, index) => (
              <button
                key={index}
                className="note-outline__marker tool-feedback"
                aria-current={activeIndex === index ? "location" : undefined}
                type="button"
                title={heading.text}
                aria-label={`跳转到：${heading.text}`}
                onClick={() => handleHeadingClick(index)}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: activeIndex === index ? 18 : Math.max(6, 16 - heading.level * 2),
                  }}
                />
              </button>
            ))}
          </div>

          <div
            hidden={!open}
            className="absolute right-0 top-11 z-10 md:right-full md:-top-3 md:mr-2"
          >
            <div className="w-[min(18rem,calc(100vw-1rem))] rounded-panel border border-border-row bg-surface shadow-popover md:w-56">
              <div className="px-3 pb-2 pt-3 text-xs font-medium text-text-muted">目录</div>
              <nav
                aria-label="正文目录"
                ref={navRef}
                className="max-h-[50vh] overflow-y-auto px-1 pb-2"
              >
                {headings.map((heading, index) => (
                  <button
                    key={index}
                    ref={activeIndex === index ? activeRef : undefined}
                    className={`block w-full truncate rounded-compact px-2 py-1 text-left text-[13px] leading-relaxed transition row-feedback focus-visible:outline-2 focus-visible:outline-focus-ring focus-visible:-outline-offset-2 ${
                      activeIndex === index
                        ? "bg-bg-selected font-medium text-text-primary"
                        : "text-text-muted"
                    }`}
                    style={{ paddingLeft: `${8 + (heading.level - 1) * 12}px` }}
                    type="button"
                    onClick={() => handleHeadingClick(index)}
                  >
                    {heading.text}
                  </button>
                ))}
              </nav>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
