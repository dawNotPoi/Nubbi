import { authNavigationSignal } from "@/lib/auth/auth-navigation";
import { getApiBaseUrl } from "@/utils/env";
import request, { requestWithNoJson } from "./request";

type FileLink = { url: string; expiresAt: number };

/**
 * @param path Nubbi 签发文件链接的业务路径。
 * @param signal 可选的页面取消信号。
 * @returns 浏览器可直接使用的链接及其到期时间。
 */
async function fetchFileLink(path: string, signal?: AbortSignal): Promise<FileLink> {
  const result = await request<FileLink>(path, undefined, "get", { signal, cache: "no-store" });
  if (result.code !== 1 || !result.data?.url || !result.data.expiresAt) {
    throw new Error(result.message || "无法取得文件访问地址");
  }
  const { url, expiresAt } = result.data;
  return {
    url: /^https?:\/\//i.test(url) ? url : `${getApiBaseUrl()}/${url.replace(/^\/+/, "")}`,
    expiresAt,
  };
}

/**
 * 将图片上传到图床。
 * @param file 待上传的图片。
 * @param signal 取消本次上传的信号。
 * @returns 已上传图片的访问地址。
 */
export const imgToGitCloud = async (file: File, signal?: AbortSignal): Promise<string> => {
  const formData = new FormData();
  formData.append("file", file);
  const response = await requestWithNoJson<{ url: string }>(
    "/image/github",
    formData,
    "post",
    { signal },
  );
  if (response.code !== 1 || !response.data?.url) {
    throw new Error(response.message || "GitHub 图床上传失败");
  }
  return response.data.url;
};

/** @param fileId 文件编号。 @returns 对象存储的限时附件下载地址。 */
export function fetchFileDownloadUrl(fileId: string): Promise<FileLink> {
  return fetchFileLink(`/file/download-url/${encodeURIComponent(fileId)}`);
}

/**
 * 从对象存储读取浏览器需要解析的预览内容；用户凭据只发送给 Nubbi 签发入口。
 * @param fileId 文件编号。
 * @param signal 关闭预览或切换文件时的取消信号。
 * @returns 文件字节及服务端设置的媒体类型。
 */
export async function fetchFilePreviewBlob(
  fileId: string,
  signal: AbortSignal,
): Promise<{ blob: Blob; contentType: string }> {
  const { url } = await fetchFileLink(`/file/preview-url/${encodeURIComponent(fileId)}?direct=1`, signal);
  const response = await fetch(url, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.any([signal, authNavigationSignal]),
  });
  if (!response.ok) throw new Error(`文件预览加载失败（${response.status}）`);
  const blob = await response.blob();
  return { blob, contentType: response.headers.get("content-type") || blob.type };
}

/**
 * @param fileId 文件编号。
 * @param signal 关闭预览或切换文件时的取消信号。
 * @returns 支持媒体及 PDF 多次范围请求的临时预览入口。
 */
export function fetchFilePreviewStreamUrl(fileId: string, signal: AbortSignal): Promise<FileLink> {
  return fetchFileLink(`/file/preview-url/${encodeURIComponent(fileId)}`, signal);
}

/** @param fileId 文件编号。 @returns 可复制给接收者的限时 Nubbi 分享入口。 */
export function fetchFileShareDownloadUrl(fileId: string): Promise<FileLink> {
  return fetchFileLink(`/file/share-url/${encodeURIComponent(fileId)}`);
}

export const updateUserAvatar = (imageUrl: string) =>
  request<{ image: string }>("/auth/avatar/update", { imageUrl });
