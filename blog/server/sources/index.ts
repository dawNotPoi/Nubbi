import { markdownSource } from "./markdown";
import { nubbiSource } from "./nubbi";
import type { ArticleSource } from "./types";

/**
 * 每个请求只访问一个来源。旧密钥、无效配置和上游故障都不能降级为本地示例。
 * @returns 仅含公开文章的读取接口。
 */
export function articleSource(): ArticleSource {
  const source = process.env.BLOG_SOURCE?.trim();
  if (source === "local") return markdownSource;
  if (source === "nubbi" || (!source && process.env.NUBBI_API_KEY?.trim())) return nubbiSource;

  const configured = [
    process.env.NUBBI_API_URL,
    process.env.NUBBI_API_TOKEN,
    process.env.NUBBI_ROOT_NOTE_ID,
    process.env.NUBBI_TAG,
  ].some((value) => value?.trim());
  if (!source && !configured && process.env.NODE_ENV === "development") return markdownSource;
  throw new Error("请检查文章来源和只读密钥配置。");
}
