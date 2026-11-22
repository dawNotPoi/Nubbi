import {
  downloadFileController,
  previewFileController,
  publicDownloadController,
  signedStreamPreviewController,
} from "@/controller/fileDelivery";
import { createDownloadUrl, createPreviewUrl, createShareUrl } from "@/controller/fileLinks";
import {
  requireAuthenticatedUser,
  type AuthenticatedUser,
} from "@/lib/authUser";
import { withAccountContext } from "@/middleware/common";
import { requireAuthWithApiKey as requireAuth } from "@/middleware/session";
import { validateParams } from "@/middleware/validator";
import { createJsonRouteRegistrar } from "@/routes/infrastructure/json-route-registrar";
import { fileIdParamsSchema, filePreviewQuerySchema } from "./schemas";
import express from "express";

const router = express.Router();
// 签名地址属于短期凭据，阻止代理或浏览器复用此前签发的响应。
router.use(["/preview-url", "/share-url", "/download-url"], (_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
const fileAccessRoutes = createJsonRouteRegistrar<"read", AuthenticatedUser>(
  router,
  {
    authorize: () => requireAuth,
    resolveActor: requireAuthenticatedUser,
  },
);

fileAccessRoutes.get("/preview-url/:fileId", {
  action: "read",
  params: fileIdParamsSchema,
  query: filePreviewQuerySchema,
  handler: ({ actor, params, query }) => createPreviewUrl(params.fileId, actor.id, query.direct === "1"),
});

fileAccessRoutes.get("/download-url/:fileId", {
  action: "read",
  params: fileIdParamsSchema,
  handler: ({ actor, params }) => createDownloadUrl(params.fileId, actor.id),
});
fileAccessRoutes.get("/share-url/:fileId", {
  action: "read",
  params: fileIdParamsSchema,
  handler: ({ actor, params }) => createShareUrl(params.fileId, actor.id),
});
router.head(
  "/stream/:fileId",
  validateParams(fileIdParamsSchema),
  withAccountContext(signedStreamPreviewController),
);
router.get(
  "/stream/:fileId",
  validateParams(fileIdParamsSchema),
  withAccountContext(signedStreamPreviewController),
);
router.get(
  "/public-download/:fileId",
  validateParams(fileIdParamsSchema),
  withAccountContext(publicDownloadController),
);
router.get(
  "/download/:fileId",
  requireAuth,
  validateParams(fileIdParamsSchema),
  withAccountContext(downloadFileController),
);
router.get(
  "/preview/:fileId",
  requireAuth,
  validateParams(fileIdParamsSchema),
  withAccountContext(previewFileController),
);

export default router;
