import type { EditorView } from "@tiptap/pm/view";
import { ownRowBounds, rangeEdges, visibleBlocks } from "./geometry";
import { BlockRangeSelection, cursorNear } from "./selection";

type VerticalRange = { top: number; bottom: number };
type PreviewBlock = VerticalRange & {
  element: Element;
  left: number;
  width: number;
  rows?: VerticalRange[];
};
const BUFFER = 120;
const EDGE = 44;
const SELECTION_GUTTER = 32;

/** 正文左侧预留和手柄同宽的扫选带，预览与松手共用横向判定。 */
function reachesColumn(left: number, right: number, rect: DOMRect): boolean {
  return left < rect.right && right >= rect.left - SELECTION_GUTTER;
}

/** 检查鼠标是否落在实际字形行框内，避免把整行文字后的空白也留给划词。 */
function hitsText(x: number, y: number, range: Range): boolean {
  for (const rect of range.getClientRects()) {
    if (x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom) return true;
  }
  return false;
}

/** 只检查点击处光标相邻的两个字符，长文章的起拖无需遍历文本节点。 */
function hitsEditorText(content: HTMLElement, x: number, y: number): boolean {
  const caret = document.caretPositionFromPoint?.(x, y);
  const fallback = caret ? null : document.caretRangeFromPoint?.(x, y);
  const node = caret?.offsetNode ?? fallback?.startContainer;
  if (!(node instanceof Text) || !content.contains(node)) return false;
  const offset = caret?.offset ?? fallback!.startOffset;
  const range = document.createRange();
  range.setStart(node, Math.max(0, offset - 1));
  range.setEnd(node, Math.min(node.length, offset + 1));
  return hitsText(x, y, range);
}

/** 根据拖动范围一次性创建真实选区，复制和删除使用同一对文档边界。 */
function commitRange(view: EditorView, first: Element, last: Element): void {
  /** 使用父节点的子节点偏移，同时兼容普通文本块和自定义节点视图。 */
  function position(element: Element, after: boolean): number {
    const parent = element.parentNode!;
    const offset = Array.prototype.indexOf.call(parent.childNodes, element) as number;
    return view.posAtDOM(parent, offset + Number(after), after ? -1 : 1);
  }
  const { state } = view;
  const from = position(first, false);
  const to = position(last, true);
  if (from >= to) return;
  view.dispatch(
    state.tr.setSelection(new BlockRangeSelection(state.doc.resolve(from), state.doc.resolve(to))),
  );
  view.focus();
}

/** 把反馈绘制在正文 DOM 之外，避免触发编辑器的内容观察器。 */
function place(box: HTMLElement, x: number, y: number, width: number, height: number): void {
  box.style.transform = `translate(${x}px, ${y}px)`;
  box.style.width = `${width}px`;
  box.style.height = `${height}px`;
}

/** 为笔记标题行及其下方的文章区域绑定桌面鼠标框选。
 * @param view 已挂载的编辑器视图。
 * @returns 卸载监听与取消活动手势的清理函数。
 */
export function bindBlockMarquee(view: EditorView): () => void {
  const content = view.dom;
  const host = content.closest<HTMLElement>(".dn-editor");
  const scrollRoot = host?.closest<HTMLElement>("[data-note-scroll-container]");
  const article = host?.closest("article");
  const heading = article?.querySelector<HTMLElement>(".note-document__title");
  if (!host || !scrollRoot || !article || !heading) return () => {};
  const container = scrollRoot;
  let cancel: (() => void) | undefined;

  /** 标题支持跨区拖出；正文按实际文字命中区区分原生划词与框选。 */
  const start = (event: PointerEvent): void => {
    if (
      event.pointerType !== "mouse" ||
      event.button !== 0 ||
      event.shiftKey ||
      event.ctrlKey ||
      event.metaKey ||
      !view.editable ||
      window.innerWidth < 768
    )
      return;
    const target = event.target;
    if (!(target instanceof Element) || !(target === container || article.contains(target))) return;
    const title = target instanceof HTMLTextAreaElement && heading.contains(target) ? target : null;
    if (
      !title &&
      target.closest(
        'button, a, input, textarea, select, [role="button"], [aria-haspopup], [draggable="true"], [contenteditable="false"], .tableWrapper, [data-node-view-wrapper]',
      )
    )
      return;
    const headingRect = heading.getBoundingClientRect();
    if (
      event.clientY < headingRect.top ||
      event.clientX >= container.getBoundingClientRect().left + container.clientWidth
    )
      return;
    const inEditor = content.contains(target);
    if (inEditor && hitsEditorText(content, event.clientX, event.clientY)) return;
    let titleText = false;
    if (title?.value) {
      const mirror = heading.querySelector("span");
      if (mirror) {
        const range = document.createRange();
        range.selectNodeContents(mirror);
        titleText = hitsText(event.clientX, event.clientY, range);
      }
    }
    const body = content.getBoundingClientRect();
    if (inEditor) event.preventDefault();
    cancel?.();
    const layerHost = host;
    const initialDoc = view.state.doc;
    const pointer = event.pointerId;
    const originX = event.clientX;
    const originY = event.clientY - body.top;
    let x = originX;
    let y = event.clientY;
    let frame = 0;
    let active = false;
    let bandTop = Infinity;
    let bandBottom = -Infinity;
    let blocks: PreviewBlock[] = [];
    const highlights = new Map<Element, HTMLElement>();
    const layer = document.createElement("div");
    layer.className = "dn-editor__marquee-layer";
    layer.setAttribute("aria-hidden", "true");
    const box = document.createElement("div");
    box.className = "dn-editor__marquee";
    layer.append(box);
    const events = new AbortController();
    const options = { signal: events.signal };
    const observer = new ResizeObserver(invalidate);

    /** 合并鼠标、滚动和重排通知，每帧只读写一次。 */
    function schedule(): void {
      if (active && !frame) frame = requestAnimationFrame(paint);
    }
    /** 图片加载、容器缩放或滚动区大小改变时重新测量可见带。 */
    function invalidate(): void {
      bandTop = Infinity;
      schedule();
    }
    /** 只保留视口附近的几何信息，越过缓存带才重新定位节点。 */
    function paint(): void {
      frame = 0;
      if (view.isDestroyed || view.state.doc !== initialDoc) {
        stop();
        return;
      }
      const rect = content.getBoundingClientRect();
      const port = container.getBoundingClientRect();
      const top = Math.max(port.top, 0);
      const bottom = Math.min(port.bottom, window.innerHeight);
      const px = Math.max(port.left, Math.min(x, port.left + container.clientWidth));
      const py = Math.max(top, Math.min(y, bottom));
      const start = Math.min(originY, py - rect.top);
      const end = Math.max(originY, py - rect.top);
      const left = Math.min(originX, px);
      const right = Math.max(originX, px);
      const intersects = reachesColumn(left, right, rect);
      const first = top - rect.top;
      const last = bottom - rect.top;
      const measured = first < bandTop || last > bandBottom;
      if (measured) {
        bandTop = first - BUFFER;
        bandBottom = last + BUFFER;
        blocks = visibleBlocks(content, top - BUFFER, bottom + BUFFER).map((element) => {
          const bounds = element.getBoundingClientRect();
          const leftEdge =
            element instanceof HTMLLIElement && element.parentElement
              ? element.parentElement.getBoundingClientRect().left
              : bounds.left;
          return {
            element,
            top: bounds.top - rect.top,
            bottom: bounds.bottom - rect.top,
            left: leftEdge - rect.left,
            width: bounds.right - leftEdge,
            rows: ownRowBounds(element)?.map((row) => ({
              top: row.top - rect.top,
              bottom: row.bottom - rect.top,
            })),
          };
        });
      }
      let coveredUntil = -Infinity;
      const hits = intersects
        ? blocks.filter((block) => {
            if (
              block.top < coveredUntil ||
              block.bottom < start ||
              block.top > end ||
              block.bottom < first ||
              block.top > last
            )
              return false;
            if (block.rows && !block.rows.some((row) => row.bottom >= start && row.top <= end))
              return false;
            // 父项的底纹已覆盖子列表，避免嵌套区域重复叠色。
            coveredUntil = block.bottom;
            return true;
          })
        : [];
      const keep = new Set(hits.map((block) => block.element));
      const speed =
        py < top + EDGE
          ? -Math.ceil((top + EDGE - py) / 3)
          : py > bottom - EDGE
            ? Math.ceil((py - bottom + EDGE) / 3)
            : 0;
      const canScroll =
        speed < 0
          ? container.scrollTop > 0
          : container.scrollTop + container.clientHeight < container.scrollHeight - 1;
      if (!layer.isConnected) {
        if (!view.state.selection.empty) layerHost.classList.add("dn-editor--reselecting");
        layerHost.append(layer);
      }
      for (const [block, mark] of highlights) {
        if (!keep.has(block)) {
          mark.remove();
          highlights.delete(block);
        }
      }
      for (const block of hits) {
        let mark = highlights.get(block.element);
        if (!mark) {
          mark = document.createElement("div");
          mark.className = "dn-editor__marquee-fill";
          layer.prepend(mark);
          highlights.set(block.element, mark);
        } else if (!measured) continue;
        place(mark, block.left, block.top, block.width, block.bottom - block.top);
      }
      const boxTop = Math.max(start, first);
      place(box, left - rect.left, boxTop, right - left, Math.max(0, Math.min(end, last) - boxTop));
      if (speed && canScroll) {
        container.scrollTop += speed;
        schedule();
      }
    }
    /** 超过轻点阈值才分配预览和监听几何变化。 */
    function move(e: PointerEvent): void {
      if (e.pointerId !== pointer) return;
      x = e.clientX;
      y = e.clientY;
      if (!active && Math.hypot(x - originX, y - event.clientY) >= 4) {
        if (
          titleText &&
          x >= headingRect.left &&
          x <= headingRect.right &&
          y >= headingRect.top &&
          y <= headingRect.bottom
        )
          return;
        active = true;
        if (title) title.blur();
        container.setPointerCapture(pointer);
        observer.observe(content);
        observer.observe(container);
      }
      schedule();
    }
    /** 松手使用最终坐标，即使最后一次移动还没进入动画帧也能命中。 */
    function finish(e: PointerEvent): void {
      if (e.pointerId !== pointer) return;
      stop();
      if (view.isDestroyed || view.state.doc !== initialDoc) return;
      if (!active) {
        if (inEditor) {
          const hit = view.posAtCoords({ left: event.clientX, top: event.clientY });
          if (hit) {
            view.dispatch(view.state.tr.setSelection(cursorNear(view.state.doc.resolve(hit.pos))));
            view.focus();
          }
        }
        return;
      }
      const rect = content.getBoundingClientRect();
      const port = container.getBoundingClientRect();
      const end = Math.max(port.top, Math.min(port.bottom, e.clientY));
      const anchor = rect.top + originY;
      const intersects = reachesColumn(
        Math.min(originX, e.clientX),
        Math.max(originX, e.clientX),
        rect,
      );
      const edges = intersects
        ? rangeEdges(content, Math.min(anchor, end), Math.max(anchor, end))
        : null;
      if (edges) commitRange(view, ...edges);
      else if (!view.state.selection.empty)
        view.dispatch(view.state.tr.setSelection(cursorNear(view.state.selection.$from)));
    }
    /** 关闭弹窗、失焦或取消拖动时一起释放所有临时资源。 */
    function stop(): void {
      events.abort();
      if (container.hasPointerCapture(pointer)) container.releasePointerCapture(pointer);
      observer.disconnect();
      cancelAnimationFrame(frame);
      layer.remove();
      layerHost.classList.remove("dn-editor--reselecting");
      cancel = undefined;
    }
    cancel = stop;
    // 文章留白交由浏览器转移焦点，起拖时只拦截与框选冲突的文字选择。
    if (!inEditor && !title)
      container.addEventListener("selectstart", (e) => e.preventDefault(), options);
    // 从已划选的标题文字再次拖出时，让指针继续驱动框选。
    title?.addEventListener("dragstart", (e) => e.preventDefault(), options);
    window.addEventListener("pointermove", move, options);
    window.addEventListener("pointerup", finish, options);
    window.addEventListener("pointercancel", stop, options);
    container.addEventListener("lostpointercapture", stop, options);
    window.addEventListener("blur", stop, options);
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          stop();
        }
      },
      { ...options, capture: true },
    );
    container.addEventListener("scroll", schedule, options);
    content.addEventListener("load", invalidate, { ...options, capture: true });
  };
  container.addEventListener("pointerdown", start);
  return () => {
    container.removeEventListener("pointerdown", start);
    cancel?.();
  };
}
