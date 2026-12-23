import { paginationQuerySchema } from "@/common/pagination";
import {
  createLegacyFolder,
  getLegacyFileList,
  getLegacyFolders,
  renameLegacyItem,
} from "@/controller/file/compatibility";
import {
  deleteManagedBatch,
  deleteManagedItem,
  getManagedFileList,
  getManagedFileStats,
  getManagedMoveConflicts,
  getManagedRecentFiles,
  moveManagedBatch,
  moveManagedItem,
} from "@/controller/file/management";
import {
  requireAuthenticatedUser,
  type AuthenticatedUser,
} from "@/lib/authUser";
import { requireAuthWithApiKey as requireAuth } from "@/middleware/session";
import { createJsonRouteRegistrar } from "@/routes/infrastructure/json-route-registrar";
import {
  createFolderSchema,
  deleteBatchSchema,
  deleteFileSchema,
  fileListQuerySchema,
  legacyListSchema,
  moveBatchSchema,
  moveConflictsSchema,
  moveFileSchema,
  recentFilesQuerySchema,
  renameFileSchema,
} from "./schemas";
import express from "express";

const router = express.Router();
type FileAction = "read" | "create" | "update" | "delete";
const fileRoutes = createJsonRouteRegistrar<FileAction, AuthenticatedUser>(
  router,
  {
    authorize: () => requireAuth,
    resolveActor: requireAuthenticatedUser,
  },
);

fileRoutes.get("/list", {
  action: "read",
  query: fileListQuerySchema,
  message: "query success",
  handler: ({ actor, query }) => getManagedFileList(actor.id, query),
});

fileRoutes.get("/recent", {
  action: "read",
  query: recentFilesQuerySchema,
  message: "query success",
  handler: ({ actor, query }) => getManagedRecentFiles(actor.id, query.limit),
});

fileRoutes.get("/stats", {
  action: "read",
  message: "query success",
  handler: ({ actor }) => getManagedFileStats(actor.id),
});

fileRoutes.post("/move-conflicts", {
  action: "read",
  body: moveConflictsSchema,
  message: "query success",
  handler: ({ actor, body }) => getManagedMoveConflicts(actor.id, body.targets),
});

fileRoutes.post("/move", {
  action: "update",
  body: moveFileSchema,
  message: "move success",
  handler: ({ actor, body }) => moveManagedItem(actor.id, body),
});

fileRoutes.post("/move-batch", {
  action: "update",
  body: moveBatchSchema,
  message: "batch move completed",
  handler: ({ actor, body }) => moveManagedBatch(actor.id, body),
});

fileRoutes.post("/delete", {
  action: "delete",
  body: deleteFileSchema,
  message: "delete success",
  handler: ({ actor, body }) => deleteManagedItem(actor.id, body),
});

fileRoutes.post("/delete-batch", {
  action: "delete",
  body: deleteBatchSchema,
  message: "batch delete completed",
  handler: ({ actor, body }) => deleteManagedBatch(actor.id, body),
});

fileRoutes.post("/list", {
  action: "read",
  body: legacyListSchema,
  handler: ({ actor, body }) => getLegacyFileList(actor.id, body.parentId, body),
});

fileRoutes.post("/createfolder", {
  action: "create",
  body: createFolderSchema,
  handler: ({ actor, body }) =>
    createLegacyFolder(actor.id, body.name, body.parentId),
});

fileRoutes.get("/folders", {
  action: "read",
  query: paginationQuerySchema,
  handler: ({ actor, query }) => getLegacyFolders(actor.id, query),
});

fileRoutes.post("/rename", {
  action: "update",
  body: renameFileSchema,
  handler: ({ actor, body }) =>
    renameLegacyItem(
      actor.id,
      body._id,
      body.name,
      body.kind,
    ),
});

export default router;
