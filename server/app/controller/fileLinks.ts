import { requireOwnedFileResource } from "@/services/fileAccess/resource";
import { createObjectReadLink, type FileLinkResult } from "@/services/fileAccess/signed-object";
import {
  buildPreviewStreamPath,
  buildPublicDownloadPath,
  FILE_SHARE_TTL_MS,
  PREVIEW_STREAM_TTL_MS,
} from "@/services/fileAccess/signatures";

/**
 * 给播放器提供可重复换取签名的媒体入口，普通预览可直接读取对象。
 * @param fileId 文件标识。
 * @param userId 已登录账号。
 * @param direct 是否直接签发对象地址。
 * @returns 预览地址和到期时间。
 */
export const createPreviewUrl = async (
  fileId: string,
  userId: string,
  direct: boolean,
): Promise<FileLinkResult> => {
  const file = await requireOwnedFileResource(fileId, userId);
  if (direct) return createObjectReadLink(file, "inline");
  const expiresAt = Date.now() + PREVIEW_STREAM_TTL_MS;
  return { url: buildPreviewStreamPath(fileId, userId, expiresAt), expiresAt };
};

/**
 * 签发可交给浏览器原生下载管理器的短时地址。
 * @param fileId 文件标识。
 * @param userId 已登录账号。
 * @returns 下载地址和到期时间。
 */
export const createDownloadUrl = async (fileId: string, userId: string): Promise<FileLinkResult> =>
  createObjectReadLink(await requireOwnedFileResource(fileId, userId), "attachment");

/**
 * 创建每次下载时重新确认归属和有效期的分享入口。
 * @param fileId 文件标识。
 * @param userId 已登录账号。
 * @returns 可分发的应用地址和到期时间。
 */
export const createShareUrl = async (fileId: string, userId: string): Promise<FileLinkResult> => {
  await requireOwnedFileResource(fileId, userId);
  const expiresAt = Date.now() + FILE_SHARE_TTL_MS;
  return { url: buildPublicDownloadPath(fileId, userId, expiresAt), expiresAt };
};
