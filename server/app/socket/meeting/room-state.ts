import logger from "@/common/logger";
import type { AuthenticatedUser } from "@/lib/authUser";
import env from "@/lib/env";
import { endOvertimeEmptyMeeting } from "@/services/meeting/lifecycle";
import type {
  MeetingMemberIdentity,
  MeetingRoomClosureReason,
} from "@/services/meeting/room-events";
import type { Namespace, Socket } from "socket.io";
import { MEETING_EVENTS } from "./events";
import { cancelPendingJoin, matchesMeetingAttempt } from "./join-attempts";
import { removePeerNegotiations } from "./peer-negotiation-state";
import type { RoomMedia, SyncedRoomMedia } from "./schemas";
import type { RoomUserInfo } from "./types";

/** 超过预定结束时间且全员离会后，延迟自动结束会议的空房宽限（5 分钟）。 */
const OVERTIME_EMPTY_GRACE_MS = 5 * 60 * 1000;

/** 每次入会单独持有媒体版本，私有身份与对外成员快照分开存放。 */
type RoomSession = MeetingMemberIdentity & { mediaRevision: number };
const socketSessions = new Map<string, RoomSession>();
/** roomId → 房间成员信息映射。 */
const roomUsers = new Map<string, Map<string, RoomUserInfo>>();
/** roomId → 会议预定结束时间戳（开始时间 + 时长）。 */
const roomScheduledEnds = new Map<string, number>();
/** roomId → 超时空房 5 分钟收尾定时器。 */
const overtimeEmptyTimers = new Map<string, NodeJS.Timeout>();

/**
 * 清理指定房间的超时空房收尾定时器。
 * @param roomId 会议 ID。
 * @returns 无返回值。
 */
function clearOvertimeEmptyTimer(roomId: string): void {
  const timer = overtimeEmptyTimers.get(roomId);
  if (timer) clearTimeout(timer);
  overtimeEmptyTimers.delete(roomId);
}

/**
 * 在房间人数归 0 且已过预定结束时间时，安排 5 分钟后自动落库结束会议。
 * @param roomId 会议 ID。
 * @returns 无返回值。
 */
function scheduleOvertimeEmptyClosureIfNeeded(roomId: string): void {
  if ((roomUsers.get(roomId)?.size ?? 0) > 0) return;
  const scheduledEndAt = roomScheduledEnds.get(roomId);
  if (scheduledEndAt === undefined || Date.now() < scheduledEndAt) return;

  clearOvertimeEmptyTimer(roomId);
  const timer = setTimeout(() => {
    overtimeEmptyTimers.delete(roomId);
    if ((roomUsers.get(roomId)?.size ?? 0) > 0) return;
    roomScheduledEnds.delete(roomId);
    void endOvertimeEmptyMeeting(roomId).catch((error: unknown) => {
      logger.error("超时空房自动结束会议失败", { roomId, error });
    });
  }, OVERTIME_EMPTY_GRACE_MS);
  timer.unref();
  overtimeEmptyTimers.set(roomId, timer);
}

/**
 * 查询 socket 所在的房间。
 * @param socketId Socket 连接 ID。
 * @returns 所在房间 ID，未在任何房间时返回 null。
 */
export function getSocketRoom(socketId: string): string | null {
  return socketSessions.get(socketId)?.roomId ?? null;
}

/**
 * 返回已登记的入会身份。异步回调可按引用检查双方是否仍在原来的会话中。
 * @param socketId 目标连接。
 * @returns 在线会话，未入会时为空。
 */
export function getRoomSession(socketId: string): Readonly<RoomSession> | undefined {
  return socketSessions.get(socketId);
}

/**
 * 拒绝晚于新连接抵达的旧请求，其他账号和同账号其他页面互不影响。
 * @param identity 新请求所属页面与入会代次。
 * @returns 同一页面是否已有相同或更新的有效席位。
 */
export function hasNewerOrEqualSeat(identity: MeetingMemberIdentity): boolean {
  const users = roomUsers.get(identity.roomId);
  if (!users) return false;
  for (const member of users.values()) {
    if (member.userId !== identity.userId) continue;
    const current = socketSessions.get(member.peerId);
    if (
      current?.clientSessionId === identity.clientSessionId &&
      current.attemptId >= identity.attemptId
    ) return true;
  }
  return false;
}

/**
 * 获取房间内的全部在线成员快照。
 * @param roomId 会议 ID。
 * @returns 当前房间成员数组。
 */
export function getRoomUsers(roomId: string): RoomUserInfo[] {
  return Array.from(roomUsers.get(roomId)?.values() ?? []);
}

/**
 * 判断房间当前是否应免于自动过期：只要仍有成员在线或处于超时空房 5 分钟宽限期内，均不自动结束。
 * @param roomId 会议 ID。
 * @returns 是否受活跃保护。
 */
export function isMeetingRoomProtectedFromExpiry(roomId: string): boolean {
  return (roomUsers.get(roomId)?.size ?? 0) > 0 || overtimeEmptyTimers.has(roomId);
}

/**
 * 记录会议的预定结束时间，供全员离会后判断是否需要启动超时空房收尾。
 * @param roomId 会议 ID。
 * @param scheduledEndAt 预定结束时间戳（毫秒）。
 * @returns 无返回值。
 */
export function recordMeetingSchedule(
  roomId: string,
  scheduledEndAt: number,
): void {
  roomScheduledEnds.set(roomId, scheduledEndAt);
  clearOvertimeEmptyTimer(roomId);
}

/**
 * 向房间广播唯一的权威成员快照。
 * @param io Socket.IO 服务实例。
 * @param roomId 会议 ID。
 * @returns 无返回值。
 */
export function syncRoomUsers(io: Namespace, roomId: string): void {
  io.to(roomId).emit(MEETING_EVENTS.MEMBERS, getRoomUsers(roomId));
}

/**
 * 仅由通过最终校验的入会请求登记新席位，媒体同步不能创建或恢复席位。
 * @param identity 已核对的入会身份。
 * @param actor 当前登录用户。
 * @param media 入会时的本地媒体开关。
 * @returns 无返回值。
 */
export function registerRoomUser(
  identity: MeetingMemberIdentity,
  actor: AuthenticatedUser,
  media?: RoomMedia,
): void {
  const { roomId, peerId, userId } = identity;
  clearOvertimeEmptyTimer(roomId);
  const users = roomUsers.get(roomId) ?? new Map<string, RoomUserInfo>();
  users.set(peerId, {
    peerId,
    userId,
    roomId,
    name: actor.name || "Guest",
    image: actor.image || "",
    isVideoEnabled: media?.isVideoEnabled ?? false,
    isAudioEnabled: media?.isAudioEnabled ?? false,
    isScreenSharing: media?.isScreenSharing ?? false,
  });
  roomUsers.set(roomId, users);
  socketSessions.set(peerId, { ...identity, mediaRevision: 0 });
}

/**
 * 在异步校验完成后同步比较并推进媒体版本。即使开关值未变也要记住新版本。
 * @param source 异步校验前已匹配请求身份的会话，离会后即使标识复用也不能写回。
 * @param mediaRevision 本次入会内递增的媒体版本。
 * @param media 当前完整的本地媒体开关。
 * @returns 是否发生了需要广播的可见变化。
 */
export function updateRoomMedia(
  source: Readonly<RoomSession>,
  mediaRevision: number,
  media: SyncedRoomMedia,
): boolean {
  const { roomId, peerId } = source;
  const session = socketSessions.get(peerId);
  if (session !== source || mediaRevision <= session.mediaRevision) return false;
  const users = roomUsers.get(roomId);
  if (!users) return false;
  const member = users.get(peerId);
  if (!member) return false;

  session.mediaRevision = mediaRevision;
  const isScreenSharing = media.isScreenSharing ?? false;
  if (
    member.isAudioEnabled === media.isAudioEnabled &&
    member.isVideoEnabled === media.isVideoEnabled &&
    member.isScreenSharing === isScreenSharing
  ) return false;

  users.set(peerId, {
    ...member,
    isAudioEnabled: media.isAudioEnabled,
    isVideoEnabled: media.isVideoEnabled,
    isScreenSharing,
  });
  return true;
}

/**
 * 移除房间成员并清理其协商代次；若房间人数归 0 且已超时则触发 5 分钟空房收尾。
 * @param socketId 离会连接的 Socket ID。
 * @returns 被移除成员原先所在的房间 ID，不在房间内时返回 null。
 */
export function removeRoomUser(socketId: string): string | null {
  removePeerNegotiations(socketId);
  const roomId = getSocketRoom(socketId);
  if (!roomId) return null;

  const users = roomUsers.get(roomId);
  users?.delete(socketId);
  if (users?.size === 0) roomUsers.delete(roomId);
  socketSessions.delete(socketId);
  scheduleOvertimeEmptyClosureIfNeeded(roomId);
  return roomId;
}

/**
 * 清理同一房间内与新连接冲突的旧席位：同标签页会话始终静默替换；开启单席位时向同账号旧端发送顶替通知。
 * @param io Socket.IO 服务实例。
 * @param input 目标房间、新连接所属账号、标签页会话代次与当前连接 ID。
 * @returns 被清理的旧连接数量。
 */
export function evictConflictingRoomSessions(
  io: Namespace,
  input: MeetingMemberIdentity,
): number {
  const users = roomUsers.get(input.roomId);
  if (!users || users.size === 0) return 0;

  let evicted = 0;
  for (const [peerId, member] of [...users.entries()]) {
    if (peerId === input.peerId || member.userId !== input.userId) continue;
    const isSameTabSession =
      socketSessions.get(peerId)?.clientSessionId === input.clientSessionId;
    if (!isSameTabSession && !env.MEETING_SINGLE_SEAT) continue;

    const existingSocket = io.sockets.get(peerId);
    if (existingSocket) cancelPendingJoin(existingSocket);
    existingSocket?.leave(input.roomId);
    removeRoomUser(peerId);
    if (!isSameTabSession && existingSocket) {
      existingSocket.emit(MEETING_EVENTS.KICKED, {
        roomId: input.roomId,
        reason: "SESSION_REPLACED",
      });
      // 先完成移出房间再短暂延迟断开底层传输，确保旧端可靠收到被顶替通知。
      const disconnectTimer = setTimeout(() => existingSocket.disconnect(true), 100);
      disconnectTimer.unref();
    } else {
      existingSocket?.disconnect(true);
    }
    evicted += 1;
  }
  return evicted;
}

/**
 * 让 socket 立即离开房间并广播最新成员列表。
 * @param io Socket.IO 服务实例。
 * @param socket 离会连接。
 * @param roomId 目标房间 ID。
 * @returns 无返回值。
 */
export function leaveRoom(
  io: Namespace,
  socket: Socket,
  roomId: string,
): void {
  socket.leave(roomId);
  const removedRoomId = removeRoomUser(socket.id);
  if (!removedRoomId) return;

  syncRoomUsers(io, removedRoomId);
}

/**
 * 处理定向离会。迟到的关页请求即使页面相同，也不得移除新连接或新代次。
 * @param io Socket.IO 服务实例。
 * @param request 已鉴权的本次入会身份。
 * @returns 无返回值。
 */
export function leaveRoomByIdentity(
  io: Namespace,
  request: MeetingMemberIdentity,
): void {
  const socket = io.sockets.get(request.peerId);
  if (socket) cancelPendingJoin(socket, request);
  if (!matchesMeetingAttempt(socketSessions.get(request.peerId), request)) return;
  socket?.leave(request.roomId);
  removeRoomUser(request.peerId);
  syncRoomUsers(io, request.roomId);
}

/**
 * 结束会议房间：清空定时与排期记录、广播结束原因并移出全部成员。
 * @param io Socket.IO 服务实例。
 * @param roomId 会议 ID。
 * @param endedBy 触发结束的操作者或系统标识。
 * @param reason 会议结束原因。
 * @returns 清理完成后的 Promise。
 */
export async function endMeetingRoom(
  io: Namespace,
  roomId: string,
  endedBy: string,
  reason: MeetingRoomClosureReason = "host_ended",
): Promise<void> {
  clearOvertimeEmptyTimer(roomId);
  roomScheduledEnds.delete(roomId);

  const socketsInRoom = await io.in(roomId).fetchSockets();
  io.to(roomId).emit(MEETING_EVENTS.ENDED, { roomId, endedBy, reason });

  socketsInRoom.forEach((memberSocket) => {
    memberSocket.leave(roomId);
    removeRoomUser(memberSocket.id);
  });
  for (const user of getRoomUsers(roomId)) removeRoomUser(user.peerId);
  roomUsers.delete(roomId);
  clearOvertimeEmptyTimer(roomId);
}
