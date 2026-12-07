import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEditorState, type Editor } from "@tiptap/react";
import { ListTree } from "lucide-react";

interface HeadingEntry {
  level: number;
  text: string;
  pos: number;
}

interface HeadingElement {
  element: HTMLElement;
  index: number;
}

const ACTIVE_HEADING_OFFSET = 96;
const HEADING_ACTIVATION_TOLERANCE = 2;
const SCROLL_END_TOLERANCE = 2;

function getScrollRoot(editor: Editor): HTMLElement | null {
  return (
    editor.view.dom.closest<HTMLElement>("[data-note-scroll-container]") ??
    editor.view.dom.closest<HTMLElement>("main")
  );
}

function extractHeadings(doc: Editor["state"]["doc"]): HeadingEntry[] {
  const headings: HeadingEntry[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "heading") {
      headings.push({
        level: node.attrs.level as number,
        text: node.textContent,
        pos,
      });
    }
  });
  return headings;
}

function scrollToHeading(editor: Editor, pos: number) {
  const dom = editor.view.nodeDOM(pos);
  if (!(dom instanceof HTMLElement)) return;

  const scrollRoot = getScrollRoot(editor);
  if (scrollRoot) {
    const rootRect = scrollRoot.getBoundingClientRect();
    const headingRect = dom.getBoundingClientRect();
    const top =
      scrollRoot.scrollTop +
      headingRect.top -
      rootRect.top -
      ACTIVE_HEADING_OFFSET;

    scrollRoot.scrollTo({
      top: Math.max(0, top),
      behavior: "smooth",
    });
    return;
  }

  window.scrollTo({
    top: Math.max(
      0,
      window.scrollY + dom.getBoundingClientRect().top - ACTIVE_HEADING_OFFSET,
    ),
    behavior: "smooth",
  });
}

function getHeadingElements(
  editor: Editor,
  headings: HeadingEntry[],
): HeadingElement[] {
  return headings.flatMap(({ pos }, index) => {
    const dom = editor.view.nodeDOM(pos);
    return dom instanceof HTMLElement ? [{ element: dom, index }] : [];
  });
}

export default function HeadingTOC({
  editor,
  isMobile,
}: {
  editor: Editor;
  isMobile: boolean;
}) {
  const doc = useEditorState({
    editor,
    selector: ({ editor: current }) => current.state.doc,
    equalityFn: Object.is,
  });
  const headings = useMemo(() => extractHeadings(doc), [doc]);
  const [activeId, setActiveId] = useState<number | null>(null);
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

  const handleHeadingClick = useCallback(
    (pos: number, index: number) => {
      setActiveId(index);
      scrollToHeading(editor, pos);
      if (isMobile) setOpen(false);
    },
    [editor, isMobile],
  );

  useEffect(() => {
    if (headings.length < 2) return;

    const headingElements = getHeadingElements(editor, headings);
    if (headingElements.length === 0) return;

    const scrollRoot = getScrollRoot(editor);
    const scrollTarget: HTMLElement | Window = scrollRoot ?? window;
    let animationFrame: number | null = null;

    const updateActiveHeading = () => {
      animationFrame = null;
      const rootTop = scrollRoot?.getBoundingClientRect().top ?? 0;
      const readingLine = rootTop + ACTIVE_HEADING_OFFSET;
      let nextActiveId = 0;

      headingElements.forEach(({ element, index }) => {
        if (
          element.getBoundingClientRect().top <=
          readingLine + HEADING_ACTIVATION_TOLERANCE
        ) {
          nextActiveId = index;
        }
      });

      if (
        scrollRoot &&
        scrollRoot.scrollTop + scrollRoot.clientHeight >=
          scrollRoot.scrollHeight - SCROLL_END_TOLERANCE
      ) {
        nextActiveId = headingElements[headingElements.length - 1].index;
      }

      setActiveId((current) =>
        current === nextActiveId ? current : nextActiveId,
      );
    };

    const scheduleUpdate = () => {
      if (animationFrame !== null) return;
      animationFrame = window.requestAnimationFrame(updateActiveHeading);
    };

    updateActiveHeading();
    scrollTarget.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);

    return () => {
      scrollTarget.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      if (animationFrame !== null) {
        window.cancelAnimationFrame(animationFrame);
      }
    };
  }, [editor, headings]);

  useEffect(() => () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);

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
  }, [activeId, open]);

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
            {headings.map((h, i) => (
              <button
                key={i}
                className="note-outline__marker tool-feedback"
                aria-current={activeId === i ? "location" : undefined}
                type="button"
                title={h.text}
                aria-label={`跳转到：${h.text}`}
                onClick={() => handleHeadingClick(h.pos, i)}
              >
                <span aria-hidden="true" style={{ width: activeId === i ? 18 : Math.max(6, 16 - h.level * 2) }} />
              </button>
            ))}
          </div>

          <div
            hidden={!open}
            className="absolute right-0 top-11 z-10 md:right-full md:-top-3 md:mr-2"
          >
            <div className="w-[min(18rem,calc(100vw-1rem))] rounded-panel border border-border-row bg-surface shadow-popover md:w-56">
              <div className="px-3 pb-2 pt-3 text-xs font-medium text-text-muted">
                目录
              </div>
              <nav aria-label="正文目录" ref={navRef} className="max-h-[50vh] overflow-y-auto px-1 pb-2">
                {headings.map((h, i) => (
                  <button
                    key={i}
                    ref={activeId === i ? activeRef : undefined}
                    className={`block w-full truncate rounded-compact px-2 py-1 text-left text-[13px] leading-relaxed transition row-feedback focus-visible:outline-2 focus-visible:outline-focus-ring focus-visible:-outline-offset-2 ${
                      activeId === i
                        ? "bg-bg-selected font-medium text-text-primary"
                        : "text-text-muted"
                    }`}
                    style={{ paddingLeft: `${8 + (h.level - 1) * 12}px` }}
                    type="button"
                    onClick={() => handleHeadingClick(h.pos, i)}
                  >
                    {h.text}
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
