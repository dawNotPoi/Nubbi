const dateFormat = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Shanghai",
});

/**
 * 文集和正文使用同一时区，避免服务端和设备显示不同日期。
 * @param value 标准时间字符串。
 * @returns 中文日期。
 */
export function formatDate(value: string): string {
  return dateFormat.format(new Date(value));
}

const numericFormat = new Intl.DateTimeFormat("sv-SE", {
  year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Shanghai",
});

/**
 * 保持首页日期纵向对齐。
 * @param value 文章发布时间。
 * @returns 年月日等宽数字日期。
 */
export function numericDate(value: string): string {
  return numericFormat.format(new Date(value)).replaceAll("-", ".");
}
