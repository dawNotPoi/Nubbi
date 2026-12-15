import { createTag, deleteTag, listTagDefinitions, listTags, updateTagColor } from "@/controller/tag";
import {
  requireAuthenticatedUser,
  type AuthenticatedUser,
} from "@/lib/authUser";
import { requireAuthWithApiKey as requireAuth } from "@/middleware/session";
import { createJsonRouteRegistrar } from "@/routes/infrastructure/json-route-registrar";
import { existingTagBodySchema, tagColorBodySchema, tagListQuerySchema, tagNameBodySchema } from "@/routes/tag/schemas";
import express from "express";

const router = express.Router();
type TagAction = "read" | "create" | "update" | "delete";

const tagRoutes = createJsonRouteRegistrar<TagAction, AuthenticatedUser>(
  router,
  {
    authorize: () => requireAuth,
    resolveActor: requireAuthenticatedUser,
  },
);

tagRoutes.get("/list", {
  action: "read",
  query: tagListQuerySchema,
  message: "query success",
  handler: async ({ actor, query }) => {
    if (query.includeColor) return listTagDefinitions(actor.id, query);
    return listTags(actor.id, query);
  },
});

tagRoutes.post("/create", {
  action: "create",
  body: tagNameBodySchema,
  message: "create success",
  handler: ({ actor, body }) => createTag(actor.id, body.name),
});

tagRoutes.put("/color", {
  action: "update",
  body: tagColorBodySchema,
  message: "update success",
  handler: ({ actor, body }) => updateTagColor(actor.id, body),
});

tagRoutes.delete("/delete", {
  action: "delete",
  body: existingTagBodySchema,
  message: "delete success",
  handler: async ({ actor, body }) => {
    await deleteTag(actor.id, body.name);
    return null;
  },
});

export default router;
