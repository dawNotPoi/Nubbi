import { httpError } from "@/common/http-error";
import env from "@/lib/env";
import { signGetObject } from "@/services/fileObjectStorage";
import { contentType } from "mime-types";
import { extname } from "node:path";
import type { OwnedFileResource } from "./resource";

/** 已签发的地址和 Unix 毫秒到期时刻。 */
export type FileLinkResult = { url: string; expiresAt: number };

/** 对缺失或通用的上传类型，按扩展名还原媒体、文档等预览响应类型。 */
const getContentType = (file: OwnedFileResource): string => {
  const type = file.mimeType?.trim();
  if (
    type &&
    /^[\x20-\x7E]+$/.test(type) &&
    type.includes("/") &&
    !/^(application|binary)\/octet-stream(?:;|$)/i.test(type)
  ) {
    return contentType(type) || "application/octet-stream";
  }
  return contentType(file.extension || extname(file.name)) || "application/octet-stream";
};

/** 为旧客户端保留 ASCII 名称，支持扩展参数的客户端使用完整 UTF-8 名称。 */
const getContentDisposition = (name: string, disposition: "inline" | "attachment"): string => {
  const safeName = name.toWellFormed().replace(/[\x00-\x1F\x7F/\\]/g, "_");
  const fallback = safeName.replace(/[^\x20-\x7E]|["%]/g, "_");
  const encoded = encodeURIComponent(safeName).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${disposition}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
};

/**
 * 将存储权限限定到一个对象、HTTP 方法和短期窗口。
 * @param file 已验证的账号文件。
 * @param disposition 预览或下载的浏览器行为。
 * @param method 需要签名的实际 HTTP 方法。
 * @param deadline 应用分享或媒体入口的到期时间（毫秒）。
 * @returns 浏览器可达的预签名 URL 和实际到期时间。
 */
export const createObjectReadLink = async (
  file: OwnedFileResource,
  disposition: "inline" | "attachment",
  method: "GET" | "HEAD" = "GET",
  deadline?: number,
): Promise<FileLinkResult> => {
  const signingDate = new Date();
  const now = signingDate.getTime();
  const expiresIn = deadline === undefined
    ? env.FILE_S3_SIGN_TTL_SECONDS
    : Math.min(env.FILE_S3_SIGN_TTL_SECONDS, Math.floor((deadline - now) / 1000));
  if (expiresIn < 1) throw httpError(403, "访问链接已过期");
  const url = await signGetObject(file, {
    method,
    expiresIn,
    signingDate,
    contentType: getContentType(file),
    contentDisposition: getContentDisposition(file.name, disposition),
  });
  return { url, expiresAt: (Math.floor(now / 1000) + expiresIn) * 1000 };
};
