import type { Editor } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { findEditorScroller } from "../model/viewport";
import { reorderTransaction, selectedBlock, type ReorderBlock } from "./blocks";
import { startDrag, type ActiveDrag } from "./drag";
import { blockElement, blockFromTarget, type TouchPoint } from "./geometry";
import { blockPreview, emphasizeBlock, type BlockPreview, type ReorderLayers } from "./preview";

const HOLD_MS = 320;
const SLOP = 8;
const CONTROL_SELECTOR =
  'a, input, textarea, select, button:not([data-editor-image-preview]), [aria-haspopup], [role="button"]:not(.blockCodeSummary), [role="tab"], .codeToolbar';

interface DragCandidate {
  doc: ProseMirrorNode;
  target: Element;
  pointer: number;
  start: TouchPoint;
  current: TouchPoint;
  timer?: number;
  active?: { block: ReorderBlock; drag: ActiveDrag };
}

/** 触控工具栏只负责预选，手势的全部瞬时状态由绑定实例持有。 */
export interface TouchReorderBinding {
  toggleCurrent: () => void;
  dispose: () => void;
}

/** 拖动不依赖 React 状态更新频率，只在进入和离开预选或拖动态时通知视图。 */
export interface TouchFeedback extends ReorderLayers {
  host: HTMLElement;
  onArmed: (armed: boolean) => void;
  onPreview: (preview: BlockPreview | null) => void;
}

/** 读取相对布局视口的指针坐标。 */
function pointOf(event: PointerEvent): TouchPoint {
  return { x: event.clientX, y: event.clientY };
}

/**
 * 轻点与滑屏默认留给浏览器，进入拖动后才拦截移动并捕获指针。
 * @param editor 已挂载的可编辑实例。
 * @param feedback 预览层及低频的视图状态回调。
 * @returns 当前实例的预选和释放方法。
 */
export function bindTouchReorder(editor: Editor, feedback: TouchFeedback): TouchReorderBinding {
  const { view } = editor;
  const content = view.dom;
  const { host } = feedback;
  const scroller = findEditorScroller(content);
  const scope = new AbortController();
  const capture = { capture: true, signal: scope.signal };
  let candidate: DragCandidate | null = null;
  let armed: { block: ReorderBlock; restore: () => void } | null = null;
  let suppressClick = false;

  /** 工具栏预选不锁滚动，直到按下同一个块才接管指针。 */
  function disarm(): void {
    if (!armed) return;
    armed.restore();
    armed = null;
    feedback.onArmed(false);
  }

  /** 离开模式、触控中断和提交前都先恢复原生交互，避免派发事务引起重复清理。 */
  function reset(): void {
    disarm();
    if (!candidate) return;
    const { active, timer, pointer } = candidate;
    candidate = null;
    window.clearTimeout(timer);
    if (active) {
      active.drag.stop();
      feedback.onPreview(null);
      if (content.hasPointerCapture(pointer)) content.releasePointerCapture(pointer);
    }
  }

  /** 预选来自工具栏，选区跨块或当前层无其他兄弟时不进入等待态。 */
  function toggleCurrent(): void {
    if (armed || candidate) {
      reset();
      return;
    }
    if (!editor.isEditable || view.composing) return;
    const block = selectedBlock(view.state);
    if (!block || block.$start.parent.childCount < 2) return;
    const source = blockElement(view, block);
    if (!source) return;
    armed = { block, restore: emphasizeBlock(source, true) };
    feedback.onArmed(true);
  }

  /** 再次校验快照，避免长按等待期间的同步或异步图片回填移动错误节点。 */
  function activate(): void {
    if (!candidate || candidate.active) return;
    const { doc, target, pointer, current } = candidate;
    if (view.isDestroyed || !editor.isEditable || view.composing || view.state.doc !== doc) {
      reset();
      return;
    }
    // 大多数按下都是轻点或滑屏，等长按成立才查找同级节点和文档位置。
    const block = blockFromTarget(view, target, candidate.start);
    const source = block && blockElement(view, block);
    if (!block || !source || block.$start.parent.childCount < 2) {
      reset();
      return;
    }
    disarm();
    suppressClick = true;
    try {
      content.setPointerCapture(pointer);
    } catch {
      // 某些内嵌环境不提供捕获，窗口级移动和取消监听仍然有效。
    }
    candidate.active = {
      block,
      drag: startDrag({ view, host, source, block, scroller, layers: feedback, point: current }),
    };
    feedback.onPreview(blockPreview(block, source));
  }

  /** 跳过已有的控件交互；主图允许长按整块，短按预览与横滑切图照常工作。 */
  function start(event: PointerEvent): void {
    suppressClick = false;
    if (candidate || !event.isPrimary || event.button !== 0 || view.composing) {
      reset();
      return;
    }
    const target = event.target;
    if (!(target instanceof Element) || !editor.isEditable) return;
    if (!content.contains(target)) {
      if (!target.closest("[data-editor-arm]")) disarm();
      return;
    }
    if (target.closest(CONTROL_SELECTOR)) {
      disarm();
      return;
    }
    const point = pointOf(event);
    candidate = {
      doc: view.state.doc,
      target,
      pointer: event.pointerId,
      start: point,
      current: point,
    };
    if (
      armed &&
      armed.block.$start.doc === view.state.doc &&
      blockFromTarget(view, target, point)?.$start.pos === armed.block.$start.pos
    ) {
      event.preventDefault();
      activate();
    } else {
      disarm();
      candidate.timer = window.setTimeout(activate, HOLD_MS);
    }
  }

  /** 死区内保留等待状态，一旦越界立即让位给原生纵向或横向滚动。 */
  function move(event: PointerEvent): void {
    if (!candidate || event.pointerId !== candidate.pointer) return;
    const { start, active } = candidate;
    const point = pointOf(event);
    candidate.current = point;
    if (!active) {
      if (Math.hypot(point.x - start.x, point.y - start.y) > SLOP) reset();
      return;
    }
    if (event.cancelable) event.preventDefault();
    active.drag.move(point);
  }

  /** 只有同一根指针的正常释放才能向当前文档提交一次有效重排。 */
  function release(event: PointerEvent): void {
    if (!candidate || event.pointerId !== candidate.pointer) return;
    const { active } = candidate;
    const destination = active?.drag.destination(pointOf(event)) ?? null;
    reset();
    if (!active || destination === null || view.isDestroyed || !editor.isEditable) return;
    const tr = reorderTransaction(view.state, active.block, destination);
    if (!tr) return;
    // 从可视区上方移走节点会触发浏览器的滚动锚定。保留投放时的位置，避免跳动一行。
    const scrollTop = scroller.scrollTop;
    view.dispatch(tr);
    if (scroller.scrollTop !== scrollTop) scroller.scrollTop = scrollTop;
  }

  /** 浏览器在按下时已经确定 touch-action，长按后需同步阻止原生滚动接管。 */
  function guardTouch(event: TouchEvent): void {
    if (event.touches.length > 1) {
      reset();
      return;
    }
    // pointerup 先于 touchend。拦截该次收尾，避免浏览器补发点击唤起键盘或触发图片翻页。
    if (!candidate?.active && !(event.type === "touchend" && suppressClick)) return;
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
  }

  /** 仅拖动态阻止系统菜单和文本选择，普通阅读与选词不受影响。 */
  function guardNative(event: Event): void {
    if (candidate?.active) event.preventDefault();
  }

  /** 吞掉同一次长按产生的合成点击，下一次独立按下立即恢复。 */
  function guardClick(event: MouseEvent): void {
    if (!suppressClick || !event.detail) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  }

  /** 外部同步、输入或选区离开待拖块时丢弃预选。 */
  function checkDocument(): void {
    if (candidate && view.state.doc !== candidate.doc) reset();
    if (
      armed &&
      (view.state.doc !== armed.block.$start.doc ||
        selectedBlock(view.state)?.$start.pos !== armed.block.$start.pos)
    )
      disarm();
  }

  /** 触控中断和意外丢失指针捕获不会写入正文。 */
  function cancelPointer(event: PointerEvent): void {
    // 浏览器会先释放按下元素的隐式捕获，再把指针交给编辑器根节点。
    if (event.type === "lostpointercapture" && event.target !== content) return;
    if (candidate?.pointer === event.pointerId) reset();
  }

  /** 在窗口里取消等待中的长按，允许其他滚动输入立即接管。 */
  function onScroll(): void {
    if (candidate && !candidate.active) reset();
  }

  /** Escape 优先退出拖动，再由宿主处理下一次关闭。 */
  function onKeyDown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || (!candidate && !armed)) return;
    event.preventDefault();
    event.stopPropagation();
    reset();
  }

  window.addEventListener("pointerdown", start, capture);
  window.addEventListener("pointermove", move, capture);
  window.addEventListener("pointerup", release, capture);
  window.addEventListener("pointercancel", cancelPointer, capture);
  content.addEventListener("lostpointercapture", cancelPointer, { signal: scope.signal });
  content.addEventListener("touchstart", guardTouch, { ...capture, passive: false });
  content.addEventListener("touchmove", guardTouch, { ...capture, passive: false });
  content.addEventListener("touchend", guardTouch, { ...capture, passive: false });
  content.addEventListener("touchcancel", reset, capture);
  content.addEventListener("selectstart", guardNative, capture);
  content.addEventListener("contextmenu", guardNative, capture);
  content.addEventListener("dragstart", guardNative, capture);
  content.addEventListener("click", guardClick, capture);
  scroller.addEventListener("scroll", onScroll, { passive: true, signal: scope.signal });
  document.addEventListener("visibilitychange", reset, capture);
  window.addEventListener("blur", reset, capture);
  window.addEventListener("keydown", onKeyDown, capture);
  editor.on("transaction", checkDocument);
  editor.on("blur", disarm);

  return {
    toggleCurrent,
    /** 卸载时连同计时器、跨窗口事件、激活动画一起释放。 */
    dispose() {
      scope.abort();
      editor.off("transaction", checkDocument);
      editor.off("blur", disarm);
      reset();
    },
  };
}
