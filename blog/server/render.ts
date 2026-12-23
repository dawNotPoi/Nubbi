import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import App from "../src/App.vue";
import type { Page, SearchMatch, Site } from "../src/contracts";
import { archiveHref, parseFilters } from "../src/navigation";
import { renderMarkdown } from "./markdown";
import { articleSource } from "./sources";
import { metadata } from "./seo/metadata";
export { robots, sitemap } from "./seo/sitemap";

const RECENT_LIMIT = 5;

/**
 * 返回与文集相同的公开结果，只发送搜索框会展示的字段。
 * @param query 用户输入的关键词。
 * @returns 最多五条匹配。
 */
export async function search(query: string): Promise<SearchMatch[]> {
  const filters = parseFilters(new URLSearchParams({ q: query }));
  const posts = await articleSource().list(filters);
  return posts.items.slice(0, RECENT_LIMIT).map(({ id, title, date }) => ({ id, title, date }));
}

/**
 * 由服务器构造可公开的快照。正文在此处完成 Markdown 渲染。
 * @param url 当前站内 URL。
 * @returns 对应页面的公开数据。
 */
async function loadPage(url: URL): Promise<Page> {
  const filters = parseFilters(url.searchParams);
  if (url.pathname === "/") {
    const posts = await articleSource().list(parseFilters(new URLSearchParams()));
    const user = process.env.BLOG_GITHUB?.trim() ?? "dawNotPoi";
    const profile = /^[a-z\d-]{1,39}$/i.test(user) ? `https://github.com/${user}` : "";
    return { kind: "home", items: posts.items.slice(0, RECENT_LIMIT), profile };
  }
  if (url.pathname === "/blog") {
    // 显式页码必须与规范值一致，避免把无效地址或重复参数收录为第一页。
    const pages = url.searchParams.getAll("page");
    if (pages.length > 1 || (pages.length === 1 && pages[0] !== String(filters.page))) {
      return { kind: "missing" };
    }
    const posts = await articleSource().list(filters);
    if (filters.page > 1 && !posts.items.length) return { kind: "missing" };
    return { kind: "archive", posts, filters };
  }
  const match = /^\/blog\/([a-zA-Z0-9-]+)$/.exec(url.pathname);
  if (match) {
    const record = await articleSource().get(match[1]);
    if (record) {
      const { content, ...post } = record;
      const { headings, html } = renderMarkdown(content, post.title);
      const previous = url.searchParams.get("from");
      const back = returnLink(previous, filters);
      return { kind: "reader", post, html, headings, back };
    }
  }
  return { kind: "missing" };
}

/** 兼容已有文章分享链接，只保留站内文集的白名单参数。 */
function returnLink(previous: string | null, filters: ReturnType<typeof parseFilters>): string {
  if (previous === "/") return "/";
  if (previous?.startsWith("/blog?")) {
    return archiveHref(parseFilters(new URLSearchParams(previous.slice(6))));
  }
  return archiveHref(filters);
}

/**
 * 直接交付可读正文，客户端只接管页面交互。以回调替换，避免正文中的美元符被二次解释。
 * @param path 站内请求路径。
 * @param template 开发或生产的 HTML 外壳。
 * @returns 已渲染页面及 HTTP 状态。
 */
export async function render(path: string, template: string): Promise<{ status: number; html: string }> {
  const url = new URL(`http://localhost${path}`);
  let page: Page;
  try {
    page = await loadPage(url);
  } catch {
    console.warn("[博客] 读取失败，请核对文章来源配置与服务状态。");
    page = { kind: "unavailable" };
  }
  const site: Site = {
    name: process.env.BLOG_SITE_NAME?.trim() || "Dawn",
    description: process.env.BLOG_SITE_DESCRIPTION?.trim() || "写代码，也写生活。",
    year: new Date().getFullYear(),
    page,
  };
  const app = await renderToString(createSSRApp(App, { site }));
  const state = JSON.stringify(site).replaceAll("<", "\\u003c");
  const html = template
    .replace("<!--site-head-->", () => metadata(site))
    .replace("<!--site-data-->", () => state)
    .replace("<!--site-app-->", () => app);
  const status = page.kind === "missing" ? 404 : page.kind === "unavailable" ? 503 : 200;
  return { status, html };
}
