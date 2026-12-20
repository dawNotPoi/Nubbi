import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { PAGE_SIZE, type Filters, type Post, type PostPage, type PostSummary } from "../../src/contracts";
import { summarizeMarkdown } from "../markdown/index";
import type { ArticleIndex, ArticleSource } from "./types";

const contentDirectory = join(process.cwd(), "content");
const FILE_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const ARTICLE_HEADER = /^# ([^\n]+)\n<!-- (\d{4}-\d{2}-\d{2}) \| ([^\n]*) -->(?:\n|$)/;
const dateSchema = z.iso.date();

/**
 * 仅收录目录直属的普通 Markdown 文件，不跟随软链接或拼接读者提供的路径。
 * @returns 文件名白名单。
 */
async function articleFiles(): Promise<string[]> {
  const entries = await readdir(contentDirectory, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && FILE_NAME.test(entry.name))
    .map((entry) => entry.name);
}

/**
 * 首两行保存标题、发布日期与标签，正文从第三行开始，避免阅读页重复显示标题。
 * @param name 已由目录清单确认的文件名。
 * @returns 供文章页与列表共用的公开文章。
 */
async function readArticle(name: string): Promise<{ summary: PostSummary; content: string }> {
  const raw = await readFile(join(contentDirectory, name), "utf8");
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const header = ARTICLE_HEADER.exec(text);
  if (!header || !header[1].trim() || !dateSchema.safeParse(header[2]).success) {
    throw new Error("本地文章缺少有效的标题、日期或标签行。");
  }
  const content = text.slice(header[0].length);
  const date = `${header[2]}T00:00:00.000Z`;
  const tags = header[3].split(",").map((tag) => tag.trim()).filter(Boolean);
  const summary: PostSummary = {
    id: name.slice(0, -3),
    title: header[1].trim(),
    category: null,
    tags: [...new Set(tags)],
    author: null,
    cover: "",
    date,
    updatedAt: date,
    excerpt: summarizeMarkdown(content),
  };
  return { summary, content };
}

/**
 * 本地目录只保存少量文章，按标题和标签字面匹配后分页，列表中不携带正文。
 * @param filters 与远端来源共用的筛选与排序条件。
 * @returns 本页摘要和命中总数。
 */
async function list(filters: Filters): Promise<PostPage> {
  const term = filters.q.toLowerCase();
  const found: PostSummary[] = [];
  for (const name of await articleFiles()) {
    const { summary: post } = await readArticle(name);
    if (filters.tag && !post.tags.includes(filters.tag)) continue;
    if (term && ![post.title, ...post.tags].some((value) => value.toLowerCase().includes(term))) {
      continue;
    }
    found.push(post);
  }

  const direction = filters.order === "oldest" ? 1 : -1;
  const field = filters.order === "updated" ? "updatedAt" : "date";
  found.sort((a, b) => direction * (a[field].localeCompare(b[field]) || a.id.localeCompare(b.id)));
  const start = (filters.page - 1) * PAGE_SIZE;
  return { items: found.slice(start, start + PAGE_SIZE), total: found.length };
}

/**
 * 用目录清单匹配公开地址，拒绝路径穿越和不在清单内的文件。
 * @param id 读者访问的文章标识。
 * @returns 文章正文或未找到。
 */
async function get(id: string): Promise<Post | null> {
  const name = (await articleFiles()).find((file) => file === `${id}.md`);
  if (!name) return null;
  const { summary, content } = await readArticle(name);
  return { ...summary, content };
}

/**
 * 使用稳定的文件名顺序；只读取当前分片的文章元数据。
 * @param offset 文章索引起点。
 * @param limit 每片上限。
 * @returns 本地文章索引。
 */
async function index(offset: number, limit: number): Promise<ArticleIndex> {
  const names = (await articleFiles()).sort();
  const items: ArticleIndex["items"] = [];
  for (const name of names.slice(offset, offset + limit)) {
    const { summary: { id, updatedAt } } = await readArticle(name);
    items.push({ id, updatedAt });
  }
  return { items, total: names.length };
}

/** 仅在显式本地站点或未连接远端的开发环境使用。 */
export const markdownSource: ArticleSource = { list, get, index };
