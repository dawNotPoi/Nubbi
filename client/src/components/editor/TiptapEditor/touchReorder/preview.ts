import type { ReorderBlock } from "./blocks";
import type { DropArea, DropTarget, TouchPoint } from "./geometry";

/** 预览只携带有限文本与已显示的缩略图，避免复制可编辑 DOM、表单或嵌套图表。 */
export interface BlockPreview {
  title: string;
  summary: string;
  image?: string;
}

/** 所有高频位移只更新编辑器之外的两个图层。 */
export interface ReorderLayers {
  layer: HTMLElement;
  ghost: HTMLElement;
  line: HTMLElement;
}

const BLOCK_NAMES: Record<string, string> = {
  paragraph: "正文",
  heading: "标题",
  blockquote: "引用",
  codeBlock: "代码",
  table: "表格",
  listItem: "列表项",
  orderedList: "有序列表",
  bulletList: "无序列表",
  image: "图片",
  horizontalRule: "分隔线",
  blockMath: "公式",
};

/**
 * 从文档头部截取一小段纯文本，不把用户 HTML 写入浮层。
 * @param block 正在移动的完整块。
 * @param source 对应的正文元素。
 * @returns 适合单张浮卡的预览内容。
 */
export function blockPreview(block: ReorderBlock, source: HTMLElement): BlockPreview {
  const { node } = block;
  const name = node.type.name;
  const image =
    name === "image"
      ? source.querySelector<HTMLImageElement>("[data-editor-image-preview] img")
      : null;
  const text = node.textBetween(0, Math.min(node.content.size, 160), " ").trim();
  return {
    title: BLOCK_NAMES[name] ?? "区块",
    summary: text || image?.alt || (name === "paragraph" ? "空段落" : ""),
    image: image?.currentSrc || image?.src,
  };
}

/**
 * 高亮和淡出通过浏览器动画层呈现，不向 ProseMirror 观察的节点写入临时属性。
 * @param source 原块的视图元素。
 * @param armed 等待按下时高亮，已经起拖时保留淡化占位。
 * @returns 立即移除当前视觉反馈的清理函数。
 */
export function emphasizeBlock(source: HTMLElement, armed: boolean): () => void {
  const duration = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? 0 : 110;
  const animation = source.animate(
    armed
      ? [
          {
            backgroundColor: "var(--editor-block-selection)",
            outline: "2px solid var(--editor-accent)",
          },
        ]
      : [{ opacity: 1 }, { opacity: 0.36 }],
    { duration, easing: "ease-out", fill: "forwards" },
  );
  return () => {
    animation.cancel();
    if (!armed && duration && source.isConnected) {
      source.animate([{ opacity: 0.36 }, { opacity: 1 }], { duration, easing: "ease-out" });
    }
  };
}

/**
 * 按布局坐标定位固定浮层，减去抽屉变换产生的包含块偏移。
 * @param layers 跟手浮卡和落点线。
 * @param point 当前手指位置。
 * @param area 视口与滚动容器的交集。
 * @param target 本帧合法落点，移出时隐藏指示线。
 * @returns 无返回值。
 */
export function paintPreview(
  layers: ReorderLayers,
  point: TouchPoint,
  area: DropArea,
  target: DropTarget | null,
): void {
  const { layer, line, ghost } = layers;
  const origin = layer.getBoundingClientRect();
  const width = Math.max(0, Math.min(320, area.right - area.left - 24));
  const left = Math.min(Math.max(point.x - width / 2, area.left + 12), area.right - width - 12);
  const top = Math.max(area.top + 6, Math.min(point.y - 72, area.bottom - 64));
  ghost.style.width = `${width}px`;
  ghost.style.transform = `translate3d(${left - origin.left}px,${top - origin.top}px,0)`;
  ghost.style.opacity = target ? "1" : "0.55";
  line.hidden = !target || target.top < area.top || target.top > area.bottom;
  if (!target || line.hidden) return;
  line.style.width = `${target.width}px`;
  line.style.transform = `translate3d(${target.left - origin.left}px,${target.top - origin.top - 1}px,0)`;
}
