import type { EditorView } from "@tiptap/pm/view";
import type { ReorderBlock } from "./blocks";
import { dropTarget, edgeVelocity, getDropArea, type TouchPoint } from "./geometry";
import { emphasizeBlock, paintPreview, type ReorderLayers } from "./preview";

/** 已激活的拖动；跟手反馈和最终投放共用同一个几何模型。 */
export interface ActiveDrag {
  move: (point: TouchPoint) => void;
  destination: (point: TouchPoint) => number | null;
  stop: () => void;
}

/** 页面、浮层、当前文档及手势起点的只读快照。 */
export interface DragOrigin {
  view: EditorView;
  host: HTMLElement;
  scroller: HTMLElement;
  layers: ReorderLayers;
  source: HTMLElement;
  block: ReorderBlock;
  point: TouchPoint;
}

/**
 * 每帧批量读取目标、更新预览，并按经过的实际时间滚动，适配高刷新率设备。
 * @param origin 已越过长按阈值或通过预选直接激活的手势。
 * @returns 本次拖动的定位和清理入口。
 */
export function startDrag(origin: DragOrigin): ActiveDrag {
  const { view, host, source, block, scroller, layers } = origin;
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  let point = origin.point;
  let frame = 0;
  let previous = 0;
  let fraction = 0;
  const restore = emphasizeBlock(source, false);
  host.dataset.reordering = "true";
  try {
    navigator.vibrate?.(12);
  } catch {
    // 受限的内嵌页面可能拒绝振动，仍允许继续拖动。
  }

  /** 手指、视口和正文的几何变化每帧只处理一次。 */
  function schedule(): void {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  /** 静止在边缘时持续滚动，在正文中部或到达边界时停止请求帧。 */
  function paint(now: number): void {
    frame = 0;
    if (view.isDestroyed || view.state.doc !== block.$start.doc) return;
    const area = getDropArea(scroller, host);
    const target = dropTarget(source, block, point, area);
    const speed = block.$start.depth && !target ? 0 : edgeVelocity(point, area);
    const elapsed = previous ? Math.min(now - previous, 32) : 16;
    const remaining = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
    const canScroll = speed < 0 ? scroller.scrollTop > 0 : speed > 0 && remaining > 0;
    paintPreview(layers, point, area, target);
    if (!canScroll) {
      previous = 0;
      fraction = 0;
      return;
    }
    previous = now;
    // 部分浏览器会把 scrollTop 舍入像素，累积小数避免热区外缘卡住。
    const distance = fraction + (speed * elapsed) / 1000;
    const pixels = Math.trunc(distance);
    fraction = distance - pixels;
    if (pixels) scroller.scrollTop += pixels;
    schedule();
  }

  scroller.addEventListener("scroll", schedule, options);
  window.addEventListener("resize", schedule, options);
  window.visualViewport?.addEventListener("scroll", schedule, options);
  window.visualViewport?.addEventListener("resize", schedule, options);
  schedule();
  return {
    /** 手指移动只记录最后一个坐标。 */
    move(next) {
      point = next;
      schedule();
    },
    /** 抬手可能领先动画帧，在最终坐标重新验证边界。 */
    destination(finalPoint) {
      return dropTarget(source, block, finalPoint, getDropArea(scroller, host))?.boundary ?? null;
    },
    /** 取消与成功投放共用同一释放路径。 */
    stop() {
      events.abort();
      cancelAnimationFrame(frame);
      restore();
      delete host.dataset.reordering;
    },
  };
}
