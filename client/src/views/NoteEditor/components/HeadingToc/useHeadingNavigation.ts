import { useEffect, useMemo, useState } from "react";
import { useEditorState, type Editor } from "@tiptap/react";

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

/**
 * @param editor 当前笔记编辑器。
 * @returns 文档滚动容器，找不到时由调用方使用窗口。
 */
function getScrollRoot(editor: Editor): HTMLElement | null {
  return (
    editor.view.dom.closest<HTMLElement>("[data-note-scroll-container]") ??
    editor.view.dom.closest<HTMLElement>("main")
  );
}

/**
 * @param doc 当前正文文档。
 * @returns 按正文顺序排列的标题文本、层级和跳转位置。
 */
function extractHeadings(doc: Editor["state"]["doc"]): HeadingEntry[] {
  const headings: HeadingEntry[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "heading") {
      headings.push({
        level: node.attrs.level as number,
        text: node.textContent.trim() || "未命名章节",
        pos,
      });
    }
  });
  return headings;
}

/**
 * 按编辑器文档位置查找标题，为固定工具栏留出滚动偏移。
 * @param editor 当前笔记编辑器。
 * @param pos 标题节点在文档中的位置。
 * @returns 无返回值。
 */
function scrollToHeading(editor: Editor, pos: number): void {
  if (editor.isDestroyed) return;
  const dom = editor.view.nodeDOM(pos);
  if (!(dom instanceof HTMLElement)) return;

  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "instant"
    : "smooth";
  const scrollRoot = getScrollRoot(editor);
  if (scrollRoot) {
    const rootRect = scrollRoot.getBoundingClientRect();
    const headingRect = dom.getBoundingClientRect();
    const top = scrollRoot.scrollTop + headingRect.top - rootRect.top - ACTIVE_HEADING_OFFSET;

    scrollRoot.scrollTo({
      top: Math.max(0, top),
      behavior,
    });
    return;
  }

  window.scrollTo({
    top: Math.max(0, window.scrollY + dom.getBoundingClientRect().top - ACTIVE_HEADING_OFFSET),
    behavior,
  });
}

/**
 * @param editor 当前笔记编辑器。
 * @param headings 从正文提取的全部标题。
 * @returns 已挂载的标题元素和原始目录索引。
 */
function getHeadingElements(editor: Editor, headings: HeadingEntry[]): HeadingElement[] {
  return headings.flatMap(({ pos }, index) => {
    const dom = editor.view.nodeDOM(pos);
    return dom instanceof HTMLElement ? [{ element: dom, index }] : [];
  });
}

/** 桌面目录轨道与手机目录抽屉共用的标题导航状态。 */
export interface HeadingNavigation {
  headings: HeadingEntry[];
  activeIndex: number | null;
  jumpToHeading: (index: number) => void;
}

/**
 * 只订阅文档变化，光标移动不重新提取标题。滚动时复用已定位的标题元素。
 * @param editor 当前笔记的编辑器实例。
 * @returns 标题条目、阅读位置和跳转操作。
 */
export function useHeadingNavigation(editor: Editor): HeadingNavigation {
  const doc = useEditorState({
    editor,
    selector: ({ editor: current }) => current.state.doc,
    equalityFn: Object.is,
  });
  const headings = useMemo(() => extractHeadings(doc), [doc]);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    if (headings.length < 2 || editor.isDestroyed) return;

    const headingElements = getHeadingElements(editor, headings);
    if (headingElements.length === 0) return;

    const scrollRoot = getScrollRoot(editor);
    const scrollTarget: HTMLElement | Window = scrollRoot ?? window;
    let animationFrame: number | null = null;

    /**
     * 按阅读位置标记当前标题，滚动到底部时始终选中最后一节。
     * @returns 无返回值。
     */
    const updateActiveHeading = (): void => {
      animationFrame = null;
      const rootTop = scrollRoot?.getBoundingClientRect().top ?? 0;
      const readingLine = rootTop + ACTIVE_HEADING_OFFSET;
      let nextActiveIndex = 0;

      headingElements.forEach(({ element, index }) => {
        if (element.getBoundingClientRect().top <= readingLine + HEADING_ACTIVATION_TOLERANCE) {
          nextActiveIndex = index;
        }
      });

      if (
        scrollRoot &&
        scrollRoot.scrollHeight > scrollRoot.clientHeight + SCROLL_END_TOLERANCE &&
        scrollRoot.scrollTop + scrollRoot.clientHeight >=
          scrollRoot.scrollHeight - SCROLL_END_TOLERANCE
      ) {
        nextActiveIndex = headingElements[headingElements.length - 1].index;
      }

      setActiveIndex((current) => (current === nextActiveIndex ? current : nextActiveIndex));
    };

    /**
     * 把一帧内的滚动和尺寸变更合并为一次位置测量。
     * @returns 无返回值。
     */
    const scheduleUpdate = (): void => {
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

  /**
   * 点击时先更新目录，再由滚动监听跟进实际阅读位置。
   * @param index 当前目录中的标题索引。
   * @returns 无返回值。
   */
  const jumpToHeading = (index: number): void => {
    const heading = headings[index];
    if (!heading) return;
    setActiveIndex(index);
    scrollToHeading(editor, heading.pos);
  };

  return { headings, activeIndex, jumpToHeading };
}
