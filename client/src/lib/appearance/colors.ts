/** 取色和持久化只使用不透明的 sRGB 颜色。 */
export interface Palette {
  page: string;
  sidebar: string;
  accent: string;
}

/** 红、绿、蓝三个通道的取值范围为 0 至 255。 */
export type Rgb = [number, number, number];

/**
 * 接受简写与粘贴的完整颜色，不允许把其他 CSS 表达式写入主题。
 * @param input 取色框输入或浏览器计算出的主题色值。
 * @returns 规范化的六位十六进制颜色，未完成时返回空值。
 */
export function normalizeHex(input: string): string | null {
  const hex = input.trim().replace(/^#/, "").toUpperCase();
  if (!/^(?:[\dA-F]{3}|[\dA-F]{6})$/.test(hex)) return null;
  return "#" + (hex.length === 3 ? hex.replace(/./g, "$&$&") : hex);
}

/**
 * @param value 本机保存的一组未知配色。
 * @returns 三项颜色是否都可安全地作为不透明颜色使用。
 */
export function isPalette(value: unknown): value is Palette {
  if (!value || typeof value !== "object") return false;
  const { page, sidebar, accent } = value as Partial<Palette>;
  return [page, sidebar, accent].every(
    (field) => typeof field === "string" && /^#[\da-f]{6}$/i.test(field),
  );
}

/**
 * @param hex 已校验的六位十六进制颜色。
 * @returns 拆分后的三个颜色通道。
 */
export function toRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

/**
 * @param rgb 取色或插值产生的三个通道。
 * @returns 取整后的规范色值。
 */
export function toHex(rgb: Rgb): string {
  return (
    "#" +
    rgb
      .map((channel) => Math.round(channel).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

/**
 * @param rgb 未做线性化的颜色通道。
 * @returns sRGB 相对亮度。
 */
function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}

/**
 * @returns 两个相对亮度之间的对比度。
 */
function contrast(a: number, b: number): number {
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * @param hex 作为衬底的颜色。
 * @returns 白字满足阅读目标时优先延续原主题的白字。
 */
export function prefersLightInk(hex: string): boolean {
  return contrast(luminance(toRgb(hex)), 1) >= 4.5;
}

/**
 * @param color 原色。
 * @param end 面向白或黑的通道端点。
 * @param weight 混入比例。
 * @returns 取整后的实际显示通道。
 */
function mix(color: Rgb, end: number, weight: number): Rgb {
  return color.map((v) => Math.round(v + (end - v) * weight)) as Rgb;
}

/**
 * 在当前区域内向对比更高的一端插值，页面与侧栏可以有完全相反的明暗。
 * @param background 该区域的真实背景。
 * @param accent 用户选择的原始强调色。
 * @param raised 页面链接也会出现在卡片和带色的次按钮上，需要为悬停叠色预留对比度。
 * @returns 可叠在该背景上的文本、图标和强调提示色。
 */
function surfaceColors(background: string, accent: string, raised: boolean) {
  const base = toRgb(background);
  const level = luminance(base);
  const dark = prefersLightInk(background);
  const end = dark ? 255 : 0;
  const ink = toHex([end, end, end]);

  /**
   * 保持原色相，只有亮度不足或文字明暗方向与所在面板相反时才进一步调整。
   * @param start 待调整颜色。
   * @param amount 初始混入黑或白的比例。
   * @param target 最低目标对比度。
   * @param onNeutral 在同方向的纯色表面上预留的对比度。
   * @returns 满足目标的最接近原色的色阶。
   */
  function shade(start: Rgb, amount: number, target: number, onNeutral = target): string {
    /**
     * @returns 文字在页面与同方向的卡片上是否都清晰。
     */
    const readable = (color: Rgb): boolean => {
      const value = luminance(color);
      return (
        (dark ? value >= level : value <= level) &&
        contrast(value, level) >= target &&
        contrast(value, dark ? 0 : 1) >= onNeutral
      );
    };
    const initial = mix(start, end, amount);
    if (readable(initial)) return toHex(initial);
    let low = amount;
    let high = 1;
    for (let i = 0; i < 10; i += 1) {
      const middle = (low + high) / 2;
      if (readable(mix(start, end, middle))) high = middle;
      else low = middle;
    }
    return toHex(mix(start, end, high));
  }

  // 次按钮悬停会在浮层上再叠一层强调色，链接比独立图标预留更多亮度空间。
  const minLinkContrast = raised ? (dark ? 8.4 : 6) : 4.5;
  const link = shade(toRgb(accent), 0, 4.5, minLinkContrast);
  // 中间亮度上继续叠深字或白字会让选中行失去对比，改为向反方向轻微提亮或压暗。
  const limited = contrast(level, end / 255) < 8;
  const wash = limited ? 255 - end : end;
  return {
    ink,
    wash: toHex([wash, wash, wash]),
    selection: limited ? toHex(mix(toRgb(accent), wash, 0.8)) : link,
    text: shade(base, dark ? 0.93 : 0.9, 7),
    muted: shade(base, dark ? 0.74 : 0.64, 4.5),
    subtle: shade(base, dark ? 0.6 : 0.54, 3),
    link,
  };
}

/**
 * 只有固定白名单内的变量进入根元素。侧栏的颜色在侧栏作用域解析，浮层沿用页面配色。
 * @param palette 已校验的原始配色。
 * @returns 主题所需的颜色与可读衍生色。
 */
export function paletteVariables(palette: Palette): Record<string, string> {
  const page = surfaceColors(palette.page, palette.accent, true);
  const sidebar = surfaceColors(palette.sidebar, palette.accent, false);
  const buttonInk = prefersLightInk(palette.accent) ? 255 : 0;
  // 黑白端点已没有继续加深或提亮的空间。对比充足时反向变化，保持悬停反馈。
  const opposite = mix(toRgb(palette.accent), buttonInk, 0.23);
  const edge = contrast(luminance(opposite), buttonInk / 255) >= 4.5 ? buttonInk : 255 - buttonInk;
  return {
    "--custom-page": palette.page,
    "--custom-sidebar": palette.sidebar,
    "--custom-accent": palette.accent,
    "--custom-button-ink": toHex([buttonInk, buttonInk, buttonInk]),
    "--custom-button-edge": toHex([edge, edge, edge]),
    "--custom-page-ink": page.ink,
    "--custom-page-text": page.text,
    "--custom-page-muted": page.muted,
    "--custom-page-subtle": page.subtle,
    "--custom-page-link": page.link,
    "--custom-sidebar-ink": sidebar.ink,
    "--custom-sidebar-wash": sidebar.wash,
    "--custom-sidebar-selection": sidebar.selection,
    "--custom-sidebar-text": sidebar.text,
    "--custom-sidebar-muted": sidebar.muted,
    "--custom-sidebar-subtle": sidebar.subtle,
    "--custom-sidebar-link": sidebar.link,
  };
}
