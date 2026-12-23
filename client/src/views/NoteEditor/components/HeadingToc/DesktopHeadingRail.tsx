import { type ReactElement, useCallback, useEffect, useRef, useState } from "react";
import type { HeadingNavigation } from "./useHeadingNavigation";

/**
 * 桌面阅读列保留原有的悬停和键盘焦点交互。
 * @param props 标题条目、当前章节与跳转动作。
 * @returns 桌面目录轨道及标题面板。
 */
export default function DesktopHeadingRail({
  headings,
  activeIndex,
  jumpToHeading,
}: HeadingNavigation): ReactElement {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLDivElement>(null);

  /**
   * @returns 无返回值，重新进入轨道时取消延时关闭。
   */
  const handleEnter = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
    setOpen(true);
  }, []);

  /**
   * @returns 无返回值，允许指针跨过轨道与目录面板的间距。
   */
  const handleLeave = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => {
      if (!navRef.current?.querySelector(":focus-visible")) setOpen(false);
    }, 150);
  }, []);

  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  useEffect(() => {
    if (!open) return;
    /** 鼠标悬停展开时焦点仍在正文，先收起目录，再把后续 Esc 交还编辑器。 */
    const dismiss = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      event.preventDefault();
      setOpen(false);
    };
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [open]);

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

  return (
    <div className="pointer-events-none sticky top-40 z-40 h-0">
      <div
        className="note-outline pointer-events-auto absolute right-2"
        onFocus={handleEnter}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !open) return;
          event.preventDefault();
          if (navRef.current?.contains(event.target as Node)) {
            railRef.current?.querySelector<HTMLButtonElement>('[aria-current="location"]')?.focus();
          }
          setOpen(false);
        }}
        onMouseEnter={handleEnter}
        onMouseLeave={handleLeave}
      >
        <div className="relative flex items-start justify-end">
          <div ref={railRef} className="note-outline__rail">
            {headings.map((heading, index) => (
              <button
                key={index}
                className="note-outline__marker tool-feedback"
                aria-current={activeIndex === index ? "location" : undefined}
                type="button"
                title={heading.text}
                aria-label={`跳转到：${heading.text}`}
                onClick={() => jumpToHeading(index)}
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

          <div hidden={!open} className="absolute right-full -top-3 z-10 mr-2">
            <div className="w-56 rounded-panel border border-border-row bg-surface shadow-popover">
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
                    onClick={() => jumpToHeading(index)}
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
