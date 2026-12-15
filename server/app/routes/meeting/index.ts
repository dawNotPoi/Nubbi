import {
  createMeeting,
  deleteHostedMeeting,
  leaveMeetingByHttp,
  prepareMeetingInvitation,
  validateMeetingAccess,
} from "@/controller/meeting/commands";
import {
  findAllMeetings,
  findHostedMeetingComments,
  findLegacyMeetingPage,
  findMeetingById,
  findMeetingPage,
  findMyMeetings,
} from "@/controller/meeting/queries";
import {
  requireAuthenticatedUser,
  type AuthenticatedUser,
} from "@/lib/authUser";
import { requireAuthWithApiKey as requireAuth } from "@/middleware/session";
import {
  createJsonRouteRegistrar,
  createPublicJsonRouteRegistrar,
} from "@/routes/infrastructure/json-route-registrar";
import {
  createMeetingBodySchema,
  deleteMeetingQuerySchema,
  leaveMeetingBodySchema,
  legacyMeetingPageSchema,
  meetingIdQuerySchema,
  meetingCommentsQuerySchema,
  meetingInvitationBodySchema,
  validateMeetingAccessBodySchema,
} from "@/routes/meeting/schemas";
import { paginationQuerySchema } from "@/common/pagination";
import express from "express";

const router = express.Router();
/** 会议路由：需要登录的操作 */
type MeetingAction = "create" | "read" | "delete";

const meetingRoutes = createJsonRouteRegistrar<
  MeetingAction,
  AuthenticatedUser
>(router, {
  authorize: () => requireAuth,
  resolveActor: requireAuthenticatedUser,
});
/** 公开会议路由：无需登录即可查看的会议信息 */
const publicMeetingRoutes =
  createPublicJsonRouteRegistrar<MeetingAction>(router);

/** 创建会议 */
meetingRoutes.post("/create", {
  action: "create",
  body: createMeetingBodySchema,
  handler: ({ actor, body }) => createMeeting(actor, body),
});

/** 查询当前用户主持的会议 */
meetingRoutes.get("/findMyMeeting", {
  action: "read",
  query: paginationQuerySchema,
  handler: ({ actor, query }) => findMyMeetings(actor, query),
});

/** 分页查询全部会议 */
meetingRoutes.get("/list", {
  action: "read",
  query: paginationQuerySchema,
  handler: ({ query }) => findMeetingPage(query),
});

/** 按旧版 schema 分页查询会议（兼容旧客户端） */
meetingRoutes.post("/findByPage", {
  action: "read",
  body: legacyMeetingPageSchema,
  handler: ({ body }) => findLegacyMeetingPage(body),
});

/** 公开：查询全部会议 */
publicMeetingRoutes.get("/findAllMeeting", {
  action: "read",
  query: paginationQuerySchema,
  handler: ({ query }) => findAllMeetings(query),
});

/** 删除自己主持的会议 */
meetingRoutes.delete("/delete", {
  action: "delete",
  query: deleteMeetingQuerySchema,
  handler: ({ actor, query }) => deleteHostedMeeting(actor, query._id),
});

/** 公开：按 ID 查询会议详情 */
publicMeetingRoutes.get("/findById", {
  action: "read",
  query: meetingIdQuerySchema,
  handler: ({ query }) => findMeetingById(query.id),
});

/** 查询会议的评论列表 */
meetingRoutes.get("/comments", {
  action: "read",
  query: meetingCommentsQuerySchema,
  handler: ({ actor, query }) =>
    findHostedMeetingComments(actor, query.id, query),
});

/** 生成普通邀请或本场专用的免输密码邀请。 */
meetingRoutes.post("/invitation", {
  action: "read",
  body: meetingInvitationBodySchema,
  handler: ({ actor, body }) => prepareMeetingInvitation(actor, body),
});

/** 验证密码或分享码并签发个人凭证。 */
meetingRoutes.post("/validateAccess", {
  action: "read",
  body: validateMeetingAccessBodySchema,
  handler: ({ actor, body }) => validateMeetingAccess(actor, body),
});

/** 关闭网页时的 HTTP keepalive 离会兜底。 */
meetingRoutes.post("/leave", {
  action: "read",
  body: leaveMeetingBodySchema,
  handler: ({ actor, body }) => leaveMeetingByHttp(actor, body),
});

export default router;
