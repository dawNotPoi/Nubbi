/** 按布局视口的 CSS 像素表示的可见矩形与底部遮挡。 */
export interface EditorViewport {
  width: number;
  height: number;
  offsetTop: number;
  offsetLeft: number;
  keyboardInset: number;
}

/**
 * 使用可视区底边扣除页面平移，避免把键盘引起的向上滚动重复计入留白。
 * @returns 本帧的可视区，不支持可视区接口时使用窗口大小。
 */
export function readEditorViewport(): EditorViewport {
  if (typeof window === "undefined") {
    return { width: 0, height: 0, offsetTop: 0, offsetLeft: 0, keyboardInset: 0 };
  }
  const viewport = window.visualViewport;
  const height = viewport?.height ?? window.innerHeight;
  const offsetTop = viewport?.offsetTop ?? 0;
  return {
    height,
    width: viewport?.width ?? window.innerWidth,
    offsetTop,
    offsetLeft: viewport?.offsetLeft ?? 0,
    keyboardInset: Math.max(0, window.innerHeight - height - offsetTop),
  };
}

/**
 * 工具栏、滚动补偿和拖动共用正文实际所在的最近纵向滚动区。
 * @param content 正文根节点。
 * @returns 滚动容器，普通页面回退到文档根元素。
 */
export function findEditorScroller(content: HTMLElement): HTMLElement {
  for (let parent = content.parentElement; parent; parent = parent.parentElement) {
    if (/^(auto|scroll|overlay)$/.test(getComputedStyle(parent).overflowY)) return parent;
  }
  return document.documentElement;
}

/**
 * 与外层模态框共用焦点边界，避免工具被模态框标记为不可交互。
 * @param content 编辑器正文。
 * @returns 可承载编辑器浮层的容器。
 */
export function editorOverlayHost(content: HTMLElement): HTMLElement {
  return content.closest<HTMLElement>('[role="dialog"],dialog[open]') ?? document.body;
}
