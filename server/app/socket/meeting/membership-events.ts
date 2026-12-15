import logger from "@/common/logger";
import { authorizeMeetingJoin } from "@/controller/meeting/realtime";
import { createMeetingIceConfiguration } from "@/services/meeting/ice-configuration";
import { runMeetingMutation } from "@/services/meeting/mutation-guard";
import { getSocketActor } from "@/socket/authentication";
import type { Namespace, Socket } from "socket.io";
import { acknowledge } from "./acknowledgement";
import { publishCommentSnapshot } from "./comment-snapshot";
import { MEETING_EVENTS } from "./events";
import {
  beginPendingJoin,
  cancelPendingJoin,
  finishPendingJoin,
  getPendingJoinFailure,
  matchesMeetingAttempt,
  type PendingJoin,
} from "./join-attempts";
import { isCurrentNegotiation } from "./peer-negotiation-state";
import { ensureMeetingRoomActive } from "./room-access";
import {
  evictConflictingRoomSessions,
  getRoomSession,
  getRoomUsers,
  getSocketRoom,
  hasNewerOrEqualSeat,
  leaveRoom,
  leaveRoomByIdentity,
  recordMeetingSchedule,
  registerRoomUser,
  removeRoomUser,
  syncRoomUsers,
  updateRoomMedia,
} from "./room-state";
import {
  joinMeetingSchema,
  leaveMeetingSchema,
  signalSchema,
  syncMeetingUserSchema,
} from "./schemas";
import type { JoinMeetingResponse } from "./types";

/**
 * 构造不暴露成员信息的失败入会响应。
 * @param reason 入会失败原因码。
 * @returns 标准化失败响应。
 */
const failedJoin = (
  reason: Extract<JoinMeetingResponse, { ok: false }>["reason"],
): JoinMeetingResponse => ({
  ok: false,
  reason,
  existingPeers: [],
  roomUsers: [],
});

/**
 * 在每一处异步边界后核对连接与请求，过期请求不能触碰已登记的席位。
 * @param socket 收到入会请求的连接。
 * @param pending 登记在途时捕获的请求。
 * @returns 失败原因，允许继续时返回空值。
 */
function checkPendingJoin(
  socket: Socket,
  pending: PendingJoin,
): "JOIN_CANCELLED" | "JOIN_TIMEOUT" | "UNAUTHORIZED" | null {
  const failure = getPendingJoinFailure(pending);
  if (failure) return failure;
  if (!socket.connected || getSocketActor(socket)?.id !== pending.identity.userId) {
    return "UNAUTHORIZED";
  }
  if (hasNewerOrEqualSeat(pending.identity)) return "JOIN_CANCELLED";
  return null;
}

/**
 * 校验访问令牌与会议状态，确认新连接就绪后同步替换席位并广播一次快照。
 * @param io 信令服务。
 * @param socket 请求连接。
 * @param payload 待校验的入会请求。
 * @returns 权限检查和成员登记结果。
 */
async function joinMeeting(
  io: Namespace,
  socket: Socket,
  payload: unknown,
): Promise<JoinMeetingResponse> {
  const actor = getSocketActor(socket);
  if (!actor || !socket.connected) return failedJoin("UNAUTHORIZED");

  const parsed = joinMeetingSchema.safeParse(payload);
  if (!parsed.success) return failedJoin("INVALID_PAYLOAD");

  const { roomId, clientSessionId, attemptId, accessToken, media } = parsed.data;
  const identity = { roomId, clientSessionId, attemptId, userId: actor.id, peerId: socket.id };
  if (hasNewerOrEqualSeat(identity)) return failedJoin("JOIN_CANCELLED");
  const pending = beginPendingJoin(socket, identity);
  if (!pending) return failedJoin("JOIN_CANCELLED");

  try {
    return await runMeetingMutation(roomId, async (): Promise<JoinMeetingResponse> => {
      const access = await authorizeMeetingJoin({
        meetingId: roomId,
        userId: actor.id,
        accessToken,
      });
      const failure = checkPendingJoin(socket, pending);
      if (failure) return failedJoin(failure);
      if (!access.ok) return failedJoin(access.reason);

      const iceServers = createMeetingIceConfiguration(actor.id);
      const joining = socket.join(roomId);
      if (joining) await joining;
      const joinFailure = checkPendingJoin(socket, pending);
      if (joinFailure) {
        if (getSocketRoom(socket.id) !== roomId) socket.leave(roomId);
        return failedJoin(joinFailure);
      }

      // 从最终检查到登记之间不再等待异步操作，避免清掉其他请求刚建立的连接。
      const previous = getRoomSession(socket.id);
      if (previous && previous.roomId !== roomId) {
        leaveRoom(io, socket, previous.roomId);
      } else if (
        previous &&
        (previous.userId !== actor.id || previous.clientSessionId !== clientSessionId)
      ) {
        // 同一连接换了页面身份时先通知其他成员释放旧协商，原页重新确认则保留连接。
        removeRoomUser(socket.id);
        syncRoomUsers(io, roomId);
      }
      evictConflictingRoomSessions(io, identity);
      recordMeetingSchedule(roomId, access.expiresAt);
      registerRoomUser(identity, actor, media);
      syncRoomUsers(io, roomId);
      const roomUsers = getRoomUsers(roomId);
      return {
        ok: true,
        attemptId,
        iceServers,
        existingPeers: roomUsers.map((user) => user.peerId).filter((id) => id !== socket.id),
        roomUsers,
      };
    });
  } finally {
    finishPendingJoin(pending);
  }
}

/**
 * 注册加入、主动离会、媒体状态同步、WebRTC 信令、测速及断线即退处理。
 * @param io 信令服务。
 * @param socket 已认证连接。
 * @returns 无返回值。
 */
export function registerMeetingMembershipEvents(
  io: Namespace,
  socket: Socket,
): void {
  socket.on(MEETING_EVENTS.JOIN, (payload: unknown, callback?: unknown) => {
    void joinMeeting(io, socket, payload)
      .then((response) => {
        acknowledge(callback, response);
        const session = getRoomSession(socket.id);
        if (response.ok && session?.attemptId === response.attemptId) {
          publishCommentSnapshot(socket, session.roomId);
        }
      })
      .catch((error: unknown) => {
        logger.error("加入会议房间失败", { socketId: socket.id, error });
        acknowledge(callback, failedJoin("JOIN_FAILED"));
      });
  });

  socket.on(MEETING_EVENTS.LEAVE, (payload: unknown) => {
    const actor = getSocketActor(socket);
    const parsed = leaveMeetingSchema.safeParse(payload);
    if (!actor || !parsed.success) return;
    leaveRoomByIdentity(io, { ...parsed.data, peerId: socket.id, userId: actor.id });
  });

  socket.on(MEETING_EVENTS.MEDIA_SYNC, (payload: unknown) => {
    void (async () => {
      const actor = getSocketActor(socket);
      const parsed = syncMeetingUserSchema.safeParse(payload);
      if (!actor || !parsed.success) return;
      const { media, mediaRevision, ...attempt } = parsed.data;
      const identity = { ...attempt, peerId: socket.id, userId: actor.id };
      const session = getRoomSession(socket.id);
      if (!session || !matchesMeetingAttempt(session, identity)) return;
      if (mediaRevision <= session.mediaRevision) return;
      if (!(await ensureMeetingRoomActive(io, identity.roomId))) return;
      if (!socket.connected || getSocketActor(socket)?.id !== actor.id) return;
      if (updateRoomMedia(session, mediaRevision, media)) {
        syncRoomUsers(io, identity.roomId);
      }
    })().catch((error: unknown) => {
      logger.error("会议成员状态同步失败", { socketId: socket.id, error });
    });
  });

  socket.on(MEETING_EVENTS.RTC_SIGNAL, (payload: unknown) => {
    void (async () => {
      if (!getSocketActor(socket)) return;
      const parsed = signalSchema.safeParse(payload);
      if (!parsed.success) return;
      const source = getRoomSession(socket.id);
      const target = getRoomSession(parsed.data.targetId);
      if (!source || !target || source.roomId !== target.roomId) return;
      if (
        !isCurrentNegotiation(
          socket.id,
          parsed.data.targetId,
          parsed.data.connectionId,
        )
      ) {
        return;
      }
      if (!(await ensureMeetingRoomActive(io, source.roomId))) return;
      if (!socket.connected || !getSocketActor(socket)) return;
      if (
        getRoomSession(socket.id) !== source ||
        getRoomSession(target.peerId) !== target
      ) return;
      if (
        !isCurrentNegotiation(
          socket.id,
          parsed.data.targetId,
          parsed.data.connectionId,
        )
      ) {
        return;
      }

      io.to(parsed.data.targetId).emit(MEETING_EVENTS.RTC_SIGNAL, {
        senderId: socket.id,
        clientSessionId: target.clientSessionId,
        attemptId: target.attemptId,
        connectionId: parsed.data.connectionId,
        signal: parsed.data.signal,
      });
    })().catch((error: unknown) => {
      logger.error("会议信令转发失败", { socketId: socket.id, error });
    });
  });

  /** 为客户端无远端媒体时提供只读往返延迟测量。 */
  socket.on(MEETING_EVENTS.PING, (_payload: unknown, callback?: unknown) => {
    if (!getSocketActor(socket)) return;
    acknowledge(callback, { ok: true });
  });

  /** 任意原因断线均立即移出房间，重连统一按重新入会处理。 */
  socket.on("disconnect", () => {
    cancelPendingJoin(socket);
    const roomId = getSocketRoom(socket.id);
    if (!roomId) return;
    leaveRoom(io, socket, roomId);
  });
}
