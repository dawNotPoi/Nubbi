/**
 * 博客由宿主显式指定，只接受没有账号、路径和查询参数的站点根地址。
 * @returns 已配置的公开来源，未接入博客时不启用文章建议。
 */
function blogOrigin(): string | undefined {
  const value = import.meta.env.VITE_BLOG_SITE_URL?.trim();
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return;
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return;
    return url.origin;
  } catch {
    return;
  }
}

const origin = blogOrigin();

interface PublicArticle {
  id: string;
  title: string;
}

/**
 * 独立博客的公开搜索使用数组协议，不经过附带主站凭据的请求封装。
 * @param query 作者在触发符后输入的关键词。
 * @param signal 查询改变或退出时由建议插件取消。
 * @returns 最多五条公开文章，链接始终由已验证的标识构造。
 */
async function search(query: string, signal: AbortSignal): Promise<PublicArticle[]> {
  const url = new URL("/api/search", origin);
  url.searchParams.set("q", query);
  const response = await fetch(url, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  });
  if (!response.ok) throw new Error("文章搜索暂不可用");
  const data: unknown = await response.json();
  if (!Array.isArray(data) || data.length > 5) throw new Error("文章搜索结果无效");
  return data.map((item: unknown) => {
    if (
      !item || typeof item !== "object" ||
      !("id" in item) || typeof item.id !== "string" || !/^[a-zA-Z0-9-]+$/.test(item.id) ||
      !("title" in item) || typeof item.title !== "string" || !item.title.trim()
    ) {
      throw new Error("文章搜索结果无效");
    }
    return { id: item.id, title: item.title.replace(/[\r\n]+/g, " ").trim() };
  });
}

/** 编辑器的可选公开来源。仅发送用户输入的搜索词。 */
export const publicArticles = origin ? { origin, search } : undefined;
