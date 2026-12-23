import { onBeforeUnmount, onMounted, ref, type Ref } from "vue";
import type { Heading } from "../../contracts";

// 原生平滑滚动在最后一小段明显减速，标题接近目标位置即可切换目录。
const ANCHOR_LEAD = 56;

/**
 * 根据标题实际滚动锚点高亮目录；图像、图表加载或设备旋转时重新缓存布局。
 * @param article 含标题和封面的整篇文章。
 * @param body 排除头尾导航后的阅读区域。
 * @param headings 正文提供的章节，按文档顺序排列。
 * @returns 当前章节与已读百分比。
 */
export function useReadingPosition(
  article: Readonly<Ref<HTMLElement | null>>,
  body: Readonly<Ref<HTMLElement | null>>,
  headings: Heading[],
): { activeId: Ref<string>; progress: Ref<number> } {
  const activeId = ref("");
  const progress = ref(0);
  let frame = 0;
  let observer: ResizeObserver | undefined;
  let points: number[] = [];
  let start = 0;
  let end = 0;
  let limit = 0;

  /**
   * 尾部若干标题可能共用同一个滚动终点，优先保留显式点击的锚点。
   * @param y 窗口当前的文档滚动位置。
   * @returns 当前章节下标，尚未读到第一节时返回 -1。
   */
  function locate(y: number): number {
    const hash = location.hash.slice(1);
    const target = hash ? headings.findIndex(heading => heading.id === hash) : -1;
    if (target >= 0 && Math.abs(y - Math.min(limit, points[target])) <= ANCHOR_LEAD) {
      return target;
    }
    if (y > 0 && y >= limit - 1) return points.length - 1;
    return points.findLastIndex(top => y >= top - 1);
  }

  /** 滚动过程中只读取文档坐标，避免为每个标题重新计算样式。 */
  function update(): void {
    frame = 0;
    const y = Math.max(0, window.scrollY);
    const finished = y >= end - 1;
    progress.value = finished ? 100 : Math.max(0, Math.round((y - start) / (end - start) * 100));
    activeId.value = headings[locate(y)]?.id ?? "";
  }

  /** 每帧合并连续滚动事件。 */
  function schedule(): void {
    if (!frame) frame = requestAnimationFrame(update);
  }

  /** 标题边距由响应式样式定义，与浏览器原生锚点对齐。 */
  function measure(): void {
    if (!article.value || !body.value) return;
    const y = window.scrollY;
    const offset = parseFloat(getComputedStyle(article.value).scrollMarginTop) || 0;
    start = Math.max(0, article.value.getBoundingClientRect().top + y - offset);
    end = body.value.getBoundingClientRect().bottom + y - window.innerHeight;
    limit = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    points = headings.map(({ id }) => {
      const title = document.getElementById(id);
      if (!title) return Infinity;
      const margin = parseFloat(getComputedStyle(title).scrollMarginTop) || 0;
      return title.getBoundingClientRect().top + y - margin;
    });
    schedule();
  }

  onMounted(() => {
    if (!article.value || !body.value) return;
    observer = new ResizeObserver(measure);
    observer.observe(article.value);
    observer.observe(body.value);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("hashchange", schedule);
    window.addEventListener("resize", measure);
    measure();
  });
  onBeforeUnmount(() => {
    observer?.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("hashchange", schedule);
    window.removeEventListener("resize", measure);
    cancelAnimationFrame(frame);
  });

  return { activeId, progress };
}
