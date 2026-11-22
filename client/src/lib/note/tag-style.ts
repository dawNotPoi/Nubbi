/** 标签名称对应的稳定柔和色组，首页与编辑器共用。 */
const TAG_STYLES = [
  "bg-[var(--tag-sky-bg)] text-[var(--tag-sky-text)]",
  "bg-[var(--tag-emerald-bg)] text-[var(--tag-emerald-text)]",
  "bg-[var(--tag-amber-bg)] text-[var(--tag-amber-text)]",
  "bg-[var(--tag-violet-bg)] text-[var(--tag-violet-text)]",
  "bg-[var(--tag-rose-bg)] text-[var(--tag-rose-text)]",
  "bg-[var(--tag-orange-bg)] text-[var(--tag-orange-text)]",
  "bg-[var(--tag-cyan-bg)] text-[var(--tag-cyan-text)]",
  "bg-[var(--tag-lime-bg)] text-[var(--tag-lime-text)]"
] as const;

/**
 * 保留既有名称散列规则，避免同一标签在不同页面变色。
 * @param value 标签名称。
 * @returns 标签的背景和文字语义样式。
 */
export function getTagStyle(value: string): string {
  let hash = 0;
  for (const char of value) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return TAG_STYLES[hash % TAG_STYLES.length];
}
