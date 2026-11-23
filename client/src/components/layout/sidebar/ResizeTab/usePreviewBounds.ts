import { useLayoutEffect, type RefObject } from "react";

/**
 * 让收纳侧栏的唤起区和抽屉共用当前页面标题下沿，兼容异步页面与嵌套滚动。
 * @param layerRef 收纳态的浮层容器。
 * @param collapsed 是否启用桌面悬停预览。
 * @returns 无返回值。
 */
export function usePreviewBounds(layerRef: RefObject<HTMLDivElement | null>, collapsed: boolean): void {
  useLayoutEffect(() => {
    const layer = layerRef.current;
    const content = layer?.parentElement?.querySelector<HTMLElement>("[data-workspace-content]");
    if (!collapsed || !layer || !content) return;

    const selector = "[data-sidebar-preview-boundary]";
    let boundaries: Element[] = [];
    let frame = 0;

    /** 只为当前视口内的标题留空间；已经滚走的标题不占位。 */
    const measure = () => {
      frame = 0;
      let bottom = 0;
      for (const boundary of boundaries) {
        const rect = boundary.getBoundingClientRect();
        if (rect.height && rect.top < window.innerHeight) bottom = Math.max(bottom, rect.bottom);
      }
      layer.style.setProperty("--sidebar-preview-boundary", `${Math.ceil(bottom)}px`);
    };

    /** 将一次滚动或布局变化产生的多次通知合并到同一帧。 */
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const resize = new ResizeObserver(schedule);
    /** 路由和加载占位可能替换标题节点，只监听仍在页面上的标题。 */
    const bindBoundaries = () => {
      const next = Array.from(content.querySelectorAll(selector));
      for (const el of boundaries) if (!next.includes(el)) resize.unobserve(el);
      for (const el of next) if (!boundaries.includes(el)) resize.observe(el);
      boundaries = next;
    };
    bindBoundaries();
    measure();
    const mutations = new MutationObserver((records) => {
      // 编辑器正文的常规输入不会替换页面标题。
      for (const record of records) {
        const nodes = [...record.addedNodes, ...record.removedNodes];
        if (nodes.some(node => node instanceof Element && (node.matches(selector) || node.querySelector(selector)))) {
          bindBoundaries();
          break;
        }
      }
      schedule();
    });
    mutations.observe(content, { childList: true, subtree: true });
    content.addEventListener("scroll", schedule, true);
    content.addEventListener("load", schedule, true);
    window.addEventListener("resize", schedule);
    return () => {
      mutations.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
      content.removeEventListener("scroll", schedule, true);
      content.removeEventListener("load", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, [collapsed, layerRef]);
}
