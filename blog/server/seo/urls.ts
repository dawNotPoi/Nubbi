/**
 * 对外链接只由部署配置产生。未配置或根地址无效时按预览站处理。
 * @returns 不带尾斜杠的站点源，预览时为空。
 */
export function siteOrigin(): string {
  const url = URL.parse(process.env.BLOG_SITE_URL?.trim() ?? "");
  if (!url || !["https:", "http:"].includes(url.protocol)) return "";
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return "";
  return url.origin;
}

/**
 * 文章的唯一收录地址不包含站内搜索、排序或来源。
 * @param id 已校验的文章标识。
 * @returns 从站点根目录开始的地址。
 */
export function articlePath(id: string): string {
  return `/blog/${encodeURIComponent(id)}`;
}

/**
 * 转义 HTML 属性与站点地图 XML 文本。
 * @param value 还未编码的文本。
 * @returns 可写入双引号属性或元素正文的字符串。
 */
export function escapeText(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
