import type { EditorView } from "@tiptap/pm/view";
import { blockAtHeight } from "../model/blockGeometry";
import { readEditorViewport } from "../model/viewport";
import { blockAt, type ReorderBlock } from "./blocks";

/** 手势坐标统一使用与元素边界相同的布局视口坐标。 */
export interface TouchPoint {
  x: number;
  y: number;
}

/** 可投放区域裁去屏幕外、键盘下和工具栏遮挡的部分。 */
export interface DropArea {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** 目标同时记录文档边界和投放线位置，保证看到和提交的结果一致。 */
export interface DropTarget {
  boundary: number;
  top: number;
  left: number;
  width: number;
}

const EDGE_SIZE = 64;
const MAX_SPEED = 900;

/**
 * 从真实节点外缘映射回文档，避免通过坐标误入图片按钮、表格单元格或代码工具栏。
 * @param view 当前编辑视图。
 * @param target 按下的 DOM 元素。
 * @param point 按下时的坐标，左侧留白按同一高度的实际正文行定位。
 * @returns 命中的完整排序块，阅读列空白处为空。
 */
export function blockFromTarget(
  view: EditorView,
  target: Element,
  point: TouchPoint,
): ReorderBlock | null {
  const content = view.dom;
  if (!content.contains(target)) return null;
  const hit =
    target === content && point.x < content.getBoundingClientRect().left
      ? blockAtHeight(content, point.y)
      : target;
  if (!hit || hit === content) return null;
  let element = hit;
  while (element.parentElement && element.parentElement !== content && element.tagName !== "LI") {
    element = element.parentElement;
  }
  const parent = element.parentElement;
  if (!parent || !content.contains(parent)) return null;
  const index = Array.prototype.indexOf.call(parent.childNodes, element);
  if (index < 0) return null;
  return blockAt(view.state.doc, view.posAtDOM(parent, index));
}

/**
 * 找到与同级文档节点一一对应的视图元素。选区装饰可能在整个表格外再包一层。
 * @param view 当前编辑视图。
 * @param block 按下时锁定的文档节点。
 * @returns 用于视觉反馈和定位同级节点的元素。
 */
export function blockElement(view: EditorView, block: ReorderBlock): HTMLElement | null {
  const element = view.nodeDOM(block.$start.pos);
  if (!(element instanceof HTMLElement) || !view.dom.contains(element)) return null;
  if (block.$start.depth > 0) return element.closest("li");
  let current = element;
  while (current.parentElement && current.parentElement !== view.dom) {
    current = current.parentElement;
  }
  return current;
}

/**
 * 读取实际可见的垂直区间，页面根滚动时不使用文档总高度充当视口高度。
 * @param scroller 编辑器承载的滚动区。
 * @param host 编辑器外层，记录自身工具栏的实际高度。
 * @returns 与屏幕可见区域相交的投放区。
 */
export function getDropArea(scroller: HTMLElement, host: HTMLElement): DropArea {
  const { offsetTop, offsetLeft, width, height } = readEditorViewport();
  const rect = scroller === document.documentElement ? null : scroller.getBoundingClientRect();
  const inset = parseFloat(host.style.getPropertyValue("--editor-bottom-inset")) || 0;
  return {
    top: Math.max(offsetTop, rect?.top ?? offsetTop),
    bottom: Math.min(offsetTop + height, (rect?.bottom ?? window.innerHeight) - inset),
    left: Math.max(offsetLeft, rect?.left ?? offsetLeft),
    right: Math.min(offsetLeft + width, rect?.right ?? Infinity),
  };
}

/**
 * 热区内随接近边缘二次加速，在极矮可见区缩短热区以保留中间停靠空间。
 * @param point 当前手指位置。
 * @param area 本帧可用的投放区。
 * @returns 每秒滚动像素数，负值为向上，移出容器时为零。
 */
export function edgeVelocity(point: TouchPoint, area: DropArea): number {
  if (!containsPoint(area, point)) return 0;
  const edge = Math.min(EDGE_SIZE, (area.bottom - area.top) / 3);
  const above = point.y - area.top;
  const below = area.bottom - point.y;
  const distance = Math.min(above, below);
  if (distance >= edge) return 0;
  return (above < below ? -1 : 1) * MAX_SPEED * (1 - distance / edge) ** 2;
}

/**
 * 拖出文档或进入键盘和工具栏时取消落点。
 * @param area 可用投放区。
 * @param point 当前手指位置。
 * @returns 是否仍可投放。
 */
export function containsPoint(area: DropArea, point: TouchPoint): boolean {
  return (
    point.x >= area.left && point.x < area.right && point.y >= area.top && point.y < area.bottom
  );
}

/**
 * 只在当前父级按块中心二分查找，长文不逐帧扫描节点，也不进入其他块的内部。
 * @param source 起拖块的外层元素。
 * @param block 起拖时的文档位置。
 * @param point 当前手指位置。
 * @param area 本帧可用的投放区。
 * @returns 同级块之间的边界及定位，视图结构过期或手指移出时为空。
 */
export function dropTarget(
  source: HTMLElement,
  block: ReorderBlock,
  point: TouchPoint,
  area: DropArea,
): DropTarget | null {
  const parent = source.parentElement;
  if (!parent || !source.isConnected || !containsPoint(area, point)) return null;
  const children = parent.children;
  if (children.length !== block.$start.parent.childCount || children[block.index] !== source) {
    return null;
  }
  let low = 0;
  let high = children.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    const rect = children[mid].getBoundingClientRect();
    if (point.y < rect.top + rect.height / 2) high = mid;
    else low = mid + 1;
  }
  const rect = parent.getBoundingClientRect();
  if (block.$start.depth && (point.y < rect.top - 16 || point.y > rect.bottom + 16)) return null;

  /** 以相邻节点的实际间距取中点，首尾则取对应外缘。 */
  function boundaryTop(index: number): number {
    const before = children[index - 1]?.getBoundingClientRect();
    const after = children[index]?.getBoundingClientRect();
    return before && after ? (before.bottom + after.top) / 2 : (before?.bottom ?? after.top);
  }

  // 边缘滚动时优先吸附仍在屏内的相邻边界。整屏都是长表格时等真实边界露出再允许落下。
  let top = boundaryTop(low);
  if (top < area.top && low < children.length) {
    low += 1;
    top = boundaryTop(low);
  } else if (top > area.bottom && low > 0) {
    low -= 1;
    top = boundaryTop(low);
  }
  if (top < area.top || top > area.bottom) return null;
  return { boundary: low, top, left: rect.left, width: rect.width };
}
