import { onBeforeUnmount, ref, type Ref } from "vue";

const LINK_LABEL = "复制链接";
const COPY_HINT_DURATION = 1800;

/**
 * 复制失败时保留原始文本，读者可从地址栏或代码区域手动复制。
 * @param text 当前文章的规范地址或未经高亮的代码文本。
 * @returns 按钮的短时反馈。
 */
async function writeText(text: string): Promise<string> {
  try {
    await navigator.clipboard.writeText(text);
    return "已复制";
  } catch {
    return "复制失败";
  }
}

/**
 * 链接与各代码块单独反馈，避免快速连续操作时其他按钮仍停留在复制状态。
 * @returns 链接文案和两种复制操作。
 */
export function useClipboard(): {
  linkLabel: Ref<string>;
  copyLink: () => Promise<void>;
  copyCode: (button: HTMLButtonElement, text: string) => Promise<void>;
} {
  const linkLabel = ref(LINK_LABEL);
  let linkTimer: number | undefined;
  const codeTimers = new Map<HTMLButtonElement, number>();

  /** 复制时剔除进入文章前的个人搜索词和阅读锚点。 */
  async function copyLink(): Promise<void> {
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    linkLabel.value = await writeText(canonical?.href || location.origin + location.pathname);
    window.clearTimeout(linkTimer);
    linkTimer = window.setTimeout(() => { linkLabel.value = LINK_LABEL; }, COPY_HINT_DURATION);
  }

  /**
   * 只有 Markdown 内的按钮由事件委托维护文案。
   * @param button 原代码块的复制按钮。
   * @param text 保留缩进和换行的代码。
   * @returns 复制尝试完成后结束。
   */
  async function copyCode(button: HTMLButtonElement, text: string): Promise<void> {
    button.textContent = await writeText(text);
    window.clearTimeout(codeTimers.get(button));
    codeTimers.set(button, window.setTimeout(() => {
      button.textContent = "复制";
      codeTimers.delete(button);
    }, COPY_HINT_DURATION));
  }

  onBeforeUnmount(() => {
    window.clearTimeout(linkTimer);
    for (const timer of codeTimers.values()) window.clearTimeout(timer);
  });

  return { linkLabel, copyLink, copyCode };
}
