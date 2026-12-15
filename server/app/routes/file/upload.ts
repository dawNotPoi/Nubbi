import {
  cancelUpload,
  getUploadStatus,
  initUpload,
  mergeUpload,
  signUploadChunk,
} from "@/controller/file/upload";
import {
  requireAuthenticatedUser,
  type AuthenticatedUser,
} from "@/lib/authUser";
import { requireAuthWithApiKey as requireAuth } from "@/middleware/session";
import { createJsonRouteRegistrar } from "@/routes/infrastructure/json-route-registrar";
import {
  chunkUploadBodySchema,
  initUploadBodySchema,
  mergeUploadBodySchema,
  uploadTaskParamsSchema,
} from "./upload-schemas";
import express from "express";

const router = express.Router();
type FileUploadAction = "create" | "read" | "update" | "delete";
const uploadRoutes = createJsonRouteRegistrar<
  FileUploadAction,
  AuthenticatedUser
>(router, {
  authorize: () => requireAuth,
  resolveActor: requireAuthenticatedUser,
});

uploadRoutes.post("/init", {
  action: "create",
  body: initUploadBodySchema,
  handler: ({ actor, body }) => initUpload(actor.id, body),
});

uploadRoutes.post("/upload/part-url", {
  action: "update",
  body: chunkUploadBodySchema,
  handler: ({ actor, body }) => signUploadChunk(actor.id, body),
});

uploadRoutes.post("/merge", {
  action: "update",
  body: mergeUploadBodySchema,
  handler: ({ actor, body }) => mergeUpload(actor.id, body.uploadId),
});

uploadRoutes.get("/upload/:uploadId", {
  action: "read",
  params: uploadTaskParamsSchema,
  handler: ({ actor, params }) => getUploadStatus(actor.id, params.uploadId),
});

uploadRoutes.delete("/upload/:uploadId", {
  action: "delete",
  params: uploadTaskParamsSchema,
  handler: ({ actor, params }) => cancelUpload(actor.id, params.uploadId),
});

export default router;
