/**
 * 为不同深度的目录节点预留操作按钮空间。
 * @param depth 当前节点在目录树中的深度。
 * @returns 受容器宽度限制的缩进样式值。
 */
export const depthIndent = (depth: number): string =>
  `clamp(0px, ${(depth + 1) * 12}px, calc(100% - var(--note-tools-space)))`;
