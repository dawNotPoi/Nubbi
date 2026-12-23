/** 宿主可跟随设备能力，或强制使用一套交互。 */
export type InteractionMode = "auto" | "desktop" | "touch";

/** 编辑器当前实际挂载的交互层。 */
export type EditorMode = Exclude<InteractionMode, "auto">;

/** 小于桌面断点的最大 CSS 像素宽度，供媒体查询与无媒体接口的环境共用。 */
export const TOUCH_MAX_WIDTH = 767;

/** 媒体查询以主输入设备为准，避免仅有辅助触屏的电脑失去鼠标手柄。 */
export const EDITOR_MEDIA_QUERIES = {
  narrow: `(max-width: ${TOUCH_MAX_WIDTH}px)`,
  coarse: "(pointer: coarse)",
  noHover: "(hover: none)",
} as const;

/**
 * 显式设置优先，窄窗口和不适合悬停操作的主输入设备共用触控层。
 * @param requested 宿主指定的交互方式。
 * @param capabilities 当前环境的宽度、主指针和悬停能力。
 * @returns 不包含自动选项的实际模式。
 */
export function resolveInteractionMode(
  requested: InteractionMode,
  capabilities: Record<keyof typeof EDITOR_MEDIA_QUERIES, boolean>,
): EditorMode {
  if (requested !== "auto") return requested;
  const { narrow, coarse, noHover } = capabilities;
  return narrow || coarse || noHover ? "touch" : "desktop";
}
