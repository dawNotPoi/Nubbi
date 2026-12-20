import { PAGE_SIZE } from "../../src/contracts";
import { archiveHref, MAX_PAGE } from "../../src/navigation";
import { articleSource } from "../sources";
import type { ArticleIndex } from "../sources/types";
import { articlePath, escapeText, siteOrigin } from "./urls";

const CHUNK_SIZE = 1_000;
const MAX_CHUNKS = 50_000;
const XML_HEADER = '<?xml version="1.0" encoding="UTF-8"?>';
const NAMESPACE = "http://www.sitemaps.org/schemas/sitemap/0.9";

/**
 * 搜索结果和预览由页面 noindex 控制，爬虫可访问并读取指令。
 * @returns 仅正式站点声明绝对地图地址。
 */
export function robots(): string {
  const origin = siteOrigin();
  return "User-agent: *\nAllow: /\n" + (origin ? `Sitemap: ${origin}/sitemap.xml\n` : "");
}

/** 超过一片时只返回分片地址，各分片在请求时重新读取发布状态。 */
function sitemapIndex(origin: string, count: number): string {
  if (count > MAX_CHUNKS) throw new Error("超出站点地图索引上限。");
  const nodes = Array.from({ length: count }, (_, i) =>
    `<sitemap><loc>${escapeText(origin)}/sitemap-${i + 1}.xml</loc></sitemap>`,
  );
  return `${XML_HEADER}\n<sitemapindex xmlns="${NAMESPACE}">\n${nodes.join("\n")}\n</sitemapindex>`;
}

/** 每片附上本段文章对应的文集页，避免一次请求遍历所有文章。 */
function urlSet(origin: string, index: ArticleIndex, offset: number): string {
  const nodes = offset === 0 ? [`<url><loc>${escapeText(origin)}/</loc></url>`] : [];
  const firstPage = offset / PAGE_SIZE + 1;
  const lastPage = Math.min(MAX_PAGE, Math.max(1, Math.ceil((offset + index.items.length) / PAGE_SIZE)));
  for (let page = firstPage; page <= lastPage; page++) {
    nodes.push(`<url><loc>${escapeText(origin + archiveHref({ page }))}</loc></url>`);
  }
  for (const { id, updatedAt } of index.items) {
    const address = escapeText(origin + articlePath(id));
    nodes.push(`<url><loc>${address}</loc><lastmod>${updatedAt}</lastmod></url>`);
  }
  return `${XML_HEADER}\n<urlset xmlns="${NAMESPACE}">\n${nodes.join("\n")}\n</urlset>`;
}

/**
 * 小站首页直接返回完整站点地图，超过一千篇后按需分片。
 * @param part 路径中的分片号，根地图不传。
 * @returns 有效地图的 XML，未配置公开地址或分片不存在时返回 null。
 */
export async function sitemap(part?: string): Promise<string | null> {
  const origin = siteOrigin();
  const number = part === undefined ? 1 : Number(part);
  if (!origin || !Number.isSafeInteger(number) || number < 1 || number > MAX_CHUNKS) return null;
  const offset = (number - 1) * CHUNK_SIZE;
  const index = await articleSource().index(offset, CHUNK_SIZE);
  if (index.items.length !== Math.min(CHUNK_SIZE, Math.max(0, index.total - offset))) {
    throw new Error("文章索引不完整。");
  }
  const chunks = Math.ceil(index.total / CHUNK_SIZE);
  if (part === undefined && chunks > 1) return sitemapIndex(origin, chunks);
  if (part !== undefined && (chunks <= 1 || number > chunks)) return null;
  return urlSet(origin, index, offset);
}
