import { httpError } from "@/common/http-error";
import type { AuthRequest } from "@/middleware/common";
import { requireOwnedFileResource } from "@/services/fileAccess/resource";
import {
  resolveSignedPreviewAccess,
  resolveSignedShareAccess,
  type SignedFileAccess,
} from "@/services/fileAccess/signatures";
import { createObjectReadLink } from "@/services/fileAccess/signed-object";
import type { Response } from "express";

/** 签名入口通过查询参数提供账号和截止时间。 */
type ResolveSignedAccess = (fileId: string, query: Record<string, unknown>) => SignedFileAccess | null;

/** 根据入口获得文件归属后保留请求方法重定向，让对象存储处理 Range。 */
const createDeliveryController = (
  disposition: "inline" | "attachment",
  resolveSignedAccess?: ResolveSignedAccess,
) => async (req: AuthRequest, res: Response): Promise<void> => {
  const fileId = req.params.fileId;
  if (typeof fileId !== "string" || !fileId) throw httpError(400, "文件 id 不能为空");
  const access = resolveSignedAccess?.(fileId, req.query);
  if (resolveSignedAccess && !access) throw httpError(403, "访问链接无效或已过期");
  const userId = access?.userId ?? req.user?.id;
  if (!userId) throw httpError(401, "需要登录");
  const file = await requireOwnedFileResource(fileId, userId);
  const link = await createObjectReadLink(
    file, disposition, req.method === "HEAD" ? "HEAD" : "GET", access?.expiresAt,
  );
  res.set("Referrer-Policy", "no-referrer");
  res.set("Cache-Control", "private, no-store");
  res.redirect(307, link.url);
};

/** 用媒体签名换取当前文件的预览地址。@param req 预览请求。@param res 重定向响应。@returns 无返回值。 */
export const signedStreamPreviewController = createDeliveryController("inline", resolveSignedPreviewAccess);
/** 用分享签名换取当前文件的下载地址。@param req 分享请求。@param res 重定向响应。@returns 无返回值。 */
export const publicDownloadController = createDeliveryController("attachment", resolveSignedShareAccess);
/** 校验登录账号的文件归属后下载。@param req 下载请求。@param res 重定向响应。@returns 无返回值。 */
export const downloadFileController = createDeliveryController("attachment");
/** 校验登录账号的文件归属后预览。@param req 预览请求。@param res 重定向响应。@returns 无返回值。 */
export const previewFileController = createDeliveryController("inline");
