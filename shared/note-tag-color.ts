/** 顺序与既有标签配色一致，保证未保存色组的旧标签沿用原色。 */
export const NOTE_TAG_COLORS = [
  "sky", "emerald", "amber", "violet", "rose", "orange", "cyan", "lime",
] as const;

/** 标签目录持久化色组键，由客户端主题决定具体色值。 */
export type NoteTagColor = typeof NOTE_TAG_COLORS[number];

/** 笔记通过名称关联标签目录中的颜色。 */
export type NoteTagDefinition = { name: string; color: NoteTagColor };

/**
 * 为创建预览、新标签和旧数据回退分配一致的色组。
 * @param name 标签名称。
 * @returns 名称对应的默认色组键。
 */
export function getDefaultTagColor(name: string): NoteTagColor {
  let hash = 0;
  for (const char of name.trim()) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return NOTE_TAG_COLORS[hash % NOTE_TAG_COLORS.length];
}
