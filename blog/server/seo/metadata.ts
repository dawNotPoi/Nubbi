import { PAGE_SIZE, type Page, type Site } from "../../src/contracts";
import { archiveHref, MAX_PAGE } from "../../src/navigation";
import { articlePath, escapeText, siteOrigin } from "./urls";

type Archive = Extract<Page, { kind: "archive" }>;

/** 列表筛选只供查找文章，防止搜索词被复制到搜索结果和分享卡片。 */
function isFiltered({ filters }: Archive): boolean {
  return Boolean(filters.q || filters.tag || filters.order !== "newest");
}

/** 只允许可公开访问的网页图片地址，避免把站点默认图标记成文章正文插图。 */
function coverImage(cover: string, origin: string): string | undefined {
  if (/^(?:https?:\/\/|\/(?![\\/]))/i.test(cover)) {
    const url = URL.parse(cover, origin);
    if (url && !url.username && !url.password && ["https:", "http:"].includes(url.protocol)) {
      return url.href;
    }
  }
  return undefined;
}

/** 每个归档页有独立规范地址，分页链接保留同一文章顺序。 */
function pagination(page: Archive, origin: string): string[] {
  const current = page.filters.page;
  const links = [];
  if (current > 1) {
    links.push(`<link rel="prev" href="${escapeText(origin + archiveHref({ page: current - 1 }))}">`);
  }
  if (current < MAX_PAGE && current * PAGE_SIZE < page.posts.total) {
    links.push(`<link rel="next" href="${escapeText(origin + archiveHref({ page: current + 1 }))}">`);
  }
  return links;
}

/** 保持文集、主页和文章的标题及摘要与页面可见的内容一致。 */
function describe({ page, name, description }: Site) {
  if (page.kind === "reader") {
    return {
      title: `${page.post.title} · ${name}`,
      summary: page.post.excerpt || `${name} 的文章《${page.post.title}》`,
      path: articlePath(page.post.id),
    };
  }
  if (page.kind === "archive") {
    const number = page.filters.page > 1 ? ` · 第 ${page.filters.page} 页` : "";
    const titles = page.posts.items.slice(0, 3).map(({ title }) => title).join("、");
    return {
      title: `文集${number} · ${name}`,
      summary: titles ? `${name} 的文集${number}。本页收录${titles}。` : description,
      path: archiveHref({ page: page.filters.page }),
    };
  }
  return { title: `${name} · 个人博客`, summary: description, path: "/" };
}

/** 结构化数据仅描述可收录页面，跳过未配置公开域名的预览。 */
function structuredData(site: Site, url: string, description: string, image?: string): string {
  const { page, name } = site;
  const common = { "@context": "https://schema.org", url, description, inLanguage: "zh-CN" };
  let entity: Record<string, unknown> = { "@type": "WebSite", name };
  if (page.kind === "reader") {
    const { post } = page;
    entity = {
      "@type": "BlogPosting",
      headline: post.title,
      articleSection: post.category || undefined,
      author: { "@type": "Person", name: post.author || name },
      datePublished: post.date,
      dateModified: post.updatedAt,
      mainEntityOfPage: url,
      image,
      keywords: post.tags.length ? post.tags : undefined,
    };
  } else if (page.kind === "archive") {
    entity = {
      "@type": "CollectionPage",
      name: `${name} 的文集`,
      mainEntity: {
        "@type": "ItemList",
        itemListElement: page.posts.items.map(({ id, title }, index) => ({
          "@type": "ListItem",
          position: (page.filters.page - 1) * PAGE_SIZE + index + 1,
          name: title,
          url: new URL(articlePath(id), url).href,
        })),
      },
    };
  }
  const json = JSON.stringify({ ...common, ...entity }).replaceAll("<", "\\u003c");
  return `<script type="application/ld+json">${json}</script>`;
}

/**
 * 交付首屏即可读取的搜索与分享信息，避免错误页面声明为首页的副本。
 * @param site 仅含公开信息的站点快照。
 * @returns 安全转义后的 HTML 头部片段。
 */
export function metadata(site: Site): string {
  const { page, name } = site;
  if (page.kind === "missing" || page.kind === "unavailable") {
    const message = page.kind === "missing" ? "页面不存在" : "暂时无法读取";
    return `<title>${message} · ${escapeText(name)}</title><meta name="robots" content="noindex">`;
  }
  const origin = siteOrigin();
  const filtered = page.kind === "archive" && isFiltered(page);
  const { title, summary, path } = describe(site);
  const description = Array.from(summary.replace(/\s+/g, " ").trim()).slice(0, 200).join("");
  const post = page.kind === "reader" ? page.post : undefined;
  const url = origin + path;
  const indexable = Boolean(origin) && !filtered;
  const tags = [
    `<title>${escapeText(title)}</title>`,
    `<meta name="description" content="${escapeText(description)}">`,
    `<meta name="robots" content="${indexable ? "index,follow,max-image-preview:large" : "noindex,follow"}">`,
  ];
  if (!filtered) {
    tags.push(`<link rel="canonical" href="${escapeText(url)}">`);
    if (page.kind === "archive") tags.push(...pagination(page, origin));
  }
  if (!indexable) return tags.join("\n");
  const cover = coverImage(post?.cover.trim() || "", origin);
  const image = cover || origin + "/sea.webp";
  const properties = {
    "og:locale": "zh_CN",
    "og:site_name": name,
    "og:title": title,
    "og:description": description,
    "og:type": post ? "article" : "website",
    "og:url": url,
    "og:image": image,
    ...(post && { "article:published_time": post.date, "article:modified_time": post.updatedAt }),
    ...(post?.category && { "article:section": post.category }),
  };
  for (const [property, value] of Object.entries(properties)) {
    tags.push(`<meta property="${property}" content="${escapeText(value)}">`);
  }
  for (const tag of post?.tags ?? []) {
    tags.push(`<meta property="article:tag" content="${escapeText(tag)}">`);
  }
  tags.push(
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${escapeText(title)}">`,
    `<meta name="twitter:description" content="${escapeText(description)}">`,
    `<meta name="twitter:image" content="${escapeText(image)}">`,
    structuredData(site, url, description, cover),
  );
  return tags.join("\n");
}
