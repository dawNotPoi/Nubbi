import { httpError } from "@/common/http-error";
import { getPublishedNote, listPublishedNotes, listPublishedNoteIndex } from "@/controller/open-notes/queries";
import { requireAuthenticatedUser } from "@/lib/authUser";
import { requirePublishedNotesKey } from "@/middleware/session";
import { createJsonRouteRegistrar } from "@/routes/infrastructure/json-route-registrar";
import type { PublicationGrant } from "@/services/note/publication-scope";
import express from "express";
import {
  publicationScopeSchema,
  publishedIndexQuerySchema,
  publishedNoteParamsSchema,
  publishedNotesQuerySchema,
} from "./schemas";

const router = express.Router();
// 撤回或移出目录后，新请求必须重新校验范围。
router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

const routes = createJsonRouteRegistrar<"read", PublicationGrant>(router, {
  authorize: () => requirePublishedNotesKey,
  resolveActor: (req) => {
    const rootNoteId = req.authContext?.apiKey?.metadata?.rootNoteId;
    if (typeof rootNoteId !== "string") throw httpError(403, "缺少目录授权");
    return { userId: requireAuthenticatedUser(req).id, rootNoteId: rootNoteId.toLowerCase() };
  },
});

routes.get("/", {
  action: "read",
  query: publishedNotesQuerySchema,
  handler: ({ actor, query }) => listPublishedNotes(actor, query),
});
routes.get("/index", {
  action: "read",
  query: publishedIndexQuerySchema,
  handler: ({ actor, query }) => listPublishedNoteIndex(actor, query),
});
routes.get("/:id", {
  action: "read",
  params: publishedNoteParamsSchema,
  query: publicationScopeSchema,
  handler: ({ actor, params, query }) => getPublishedNote(actor, params.id, query),
});

export default router;
