type IndexRange = { first: number; end: number };

/** 按纵向排列的同级节点二分查找，只读取区间边界的几何信息。 */
function intersectingChildren(parent: Element, top: number, bottom: number): IndexRange {
  const children = parent.children;
  /** 找到第一个下边缘触及选框、或上边缘越过选框的元素。 */
  function boundary(start: number, findEnd: boolean): number {
    let end = children.length;
    while (start < end) {
      const mid = Math.floor((start + end) / 2);
      const rect = children[mid].getBoundingClientRect();
      if (findEnd ? rect.top <= bottom : rect.bottom < top) start = mid + 1;
      else end = mid;
    }
    return start;
  }
  const first = boundary(0, false);
  return { first, end: boundary(first, true) };
}

/** 列表容器只描述缩进，选区落在其中的具体条目上。 */
function isList(element: Element): boolean {
  return element.tagName === "UL" || element.tagName === "OL";
}

/** 混合条目只用直属正文命中父项；子列表拥有独立的命中范围。
 * @param item 可能包含子列表的条目。
 * @returns 父项自身的正文行框；普通块直接使用整个边界。
 */
export function ownRowBounds(item: Element): DOMRect[] | undefined {
  if (item.tagName !== "LI") return;
  const children = Array.from(item.children);
  if (children.some(isList))
    return children.filter((child) => !isList(child)).map((child) => child.getBoundingClientRect());
}

/** 桌面扫选和触控边缘命中使用相同的列表层级。预览收集候选父子项，松手只求两个端点。 */
function* walkBlocks(
  parent: Element,
  top: number,
  bottom: number,
  candidates: boolean,
  reverse = false,
): Generator<Element, void> {
  const { first, end } = intersectingChildren(parent, top, bottom);
  for (let i = reverse ? end - 1 : first; i >= first && i < end; i += reverse ? -1 : 1) {
    const element = parent.children[i];
    if (isList(element)) {
      yield* walkBlocks(element, top, bottom, candidates, reverse);
    } else if (element.tagName === "LI") {
      if (candidates) {
        yield element;
      } else {
        const rows = ownRowBounds(element);
        if (!rows || rows.some((row) => row.bottom >= top && row.top <= bottom)) {
          yield element;
          continue;
        }
      }
      // 父项未命中时只进入子列表；多段父项正文仍作为整个条目处理。
      const children = Array.from(element.children).filter(isList);
      for (const list of reverse ? children.reverse() : children) {
        yield* walkBlocks(list, top, bottom, candidates, reverse);
      }
    } else {
      yield element;
    }
  }
}

/** 获取测量带内的区块，包含可独立选中的嵌套项。
 * @param root 正文编辑器。
 * @param top 测量带的视口上边界。
 * @param bottom 测量带的视口下边界。
 * @returns 按文档顺序排列的候选区块。
 */
export function visibleBlocks(root: HTMLElement, top: number, bottom: number): Element[] {
  return Array.from(walkBlocks(root, top, bottom, true));
}

/**
 * 只将实际命中的行归给当前块，保留段间和文末的空白区域。
 * @param root 正文编辑区。
 * @param y 长按起点的视口纵坐标。
 * @returns 对应的正文块或最深的列表项，未命中时为空。
 */
export function blockAtHeight(root: HTMLElement, y: number): Element | null {
  return walkBlocks(root, y, y, false).next().value ?? null;
}

/** 在正反两个方向二分定位，跨屏松手只读取首尾命中的区块。
 * @param root 正文编辑器。
 * @param top 框选上边缘的视口坐标。
 * @param bottom 框选下边缘的视口坐标。
 * @returns 完整区块范围的首尾，仅覆盖空隙时为空。
 */
export function rangeEdges(
  root: HTMLElement,
  top: number,
  bottom: number,
): [Element, Element] | null {
  const first = walkBlocks(root, top, bottom, false).next().value;
  const last = walkBlocks(root, top, bottom, false, true).next().value;
  return first && last ? [first, last] : null;
}
