import { onMounted, onUnmounted } from "vue";

const KEY = "dawn-color-theme";
type Theme = "light" | "dark";

/** 忽略不受支持的偏好，禁用存储时也能操作本页。 */
function preference(): Theme | undefined {
  try {
    const theme = localStorage.getItem(KEY);
    if (theme === "dark" || theme === "light") return theme;
  } catch {
    return undefined;
  }
}

/**
 * 首屏由文档 head 恢复配色。挂载后同步设备偏好和其他标签页，手动选择优先。
 * @returns 以触发按钮为圆心切换外观的回调。
 */
export function useTheme(): (event: MouseEvent) => void {
  let media: MediaQueryList;
  let selected: Theme | undefined;

  /** 未手动选择时才跟随设备切换。 */
  function apply(): void {
    document.documentElement.dataset.theme = selected ?? (media.matches ? "dark" : "light");
  }

  /** 外部更改时直接更新，避免后台标签播放动画。 */
  function sync(event: StorageEvent): void {
    if (event.key && event.key !== KEY) return;
    selected = preference();
    apply();
  }

  onMounted(() => {
    media = matchMedia("(prefers-color-scheme: dark)");
    selected = preference();
    apply();
    media.addEventListener("change", apply);
    window.addEventListener("storage", sync);
  });
  onUnmounted(() => {
    media.removeEventListener("change", apply);
    window.removeEventListener("storage", sync);
  });

  /**
   * 只给读者主动切换的页面做一次圆形揭幕。
   * @param event 当前按钮的激活事件。
   * @returns 无返回值。
   */
  return (event) => {
    const root = document.documentElement;
    selected = (selected ?? root.dataset.theme) === "dark" ? "light" : "dark";
    try {
      localStorage.setItem(KEY, selected);
    } catch {
      // 存储受限时保留内存状态。
    }
    if (!document.startViewTransition || !CSS.supports("selector(:active-view-transition-type(theme))")
      || matchMedia("(prefers-reduced-motion: reduce)").matches
      || !(event.currentTarget instanceof HTMLElement)) return apply();
    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const dark = selected === "dark";
    const transition = document.startViewTransition({ update: apply, types: ["theme"] });
    void transition.ready.then(() => {
      root.animate({
        clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
      }, {
        duration: 410,
        easing: "cubic-bezier(.22,.72,.28,1)",
        direction: dark ? "reverse" : "normal",
        pseudoElement: dark ? "::view-transition-old(root)" : "::view-transition-new(root)",
      });
    }).catch(() => { /* 快速切换时前一次快照可被浏览器跳过。 */ });
  };
}
