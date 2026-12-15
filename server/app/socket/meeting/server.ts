import logger from "@/common/logger";
import { subscribeAccountDeletionStart } from "@/services/auth/account-mutation-guard";
import {
  registerActiveMeetingRoomChecker,
  registerMeetingLeaveHandler,
  subscribeMeetingRoomClosure,
} from "@/services/meeting/room-events";
import {
  authenticateSocket,
  disconnectUserSockets,
} from "@/socket/authentication";
import type { CorsOriginCallback } from "cors";
import { Server } from "socket.io";
import registerMeetingSocketHandlers from "./index";
import {
  endMeetingRoom,
  isMeetingRoomProtectedFromExpiry,
  leaveRoomByIdentity,
} from "./room-state";

/** 会议专属 Socket.IO 命名空间路径。 */
export const MEETING_SOCKET_NAMESPACE = "/meeting";
/** 传输层保活探测间隔（10 秒）。 */
const MEETING_PING_INTERVAL_MS = 10_000;
/** 传输层保活超时（8 秒），异常断网判死窗口为 10–18 秒。 */
const MEETING_PING_TIMEOUT_MS = 8_000;

/**
 * 创建会议室专属的独立 Socket.IO 服务实例，挂载 `/meeting` 命名空间并桥接会议生命周期事件。
 * @param resolveCorsOrigin 与主 HTTP 服务一致的可信来源校验器。
 * @returns 已完成鉴权与房间状态桥接的 Socket.IO Server 实例。
 */
export function createMeetingSocketServer(
  resolveCorsOrigin: (
    origin: string | undefined,
    callback: CorsOriginCallback,
  ) => void,
): Server {
  const socketServer = new Server({
    pingInterval: MEETING_PING_INTERVAL_MS,
    pingTimeout: MEETING_PING_TIMEOUT_MS,
    cors: {
      origin: resolveCorsOrigin,
      credentials: true,
    },
  });

  // 拒绝未声明命名空间的根连接，确保全站仅会议室专属通道建立长连接。
  socketServer.use((_socket, next) => {
    next(new Error("Meeting namespace required"));
  });

  const meetingNamespace = socketServer.of(MEETING_SOCKET_NAMESPACE);
  meetingNamespace.use(authenticateSocket);

  meetingNamespace.on("connection", (socket) => {
    logger.info(`⚡ [meeting]: ${socket.id} 已连接`);
    registerMeetingSocketHandlers(meetingNamespace, socket);
    socket.on("disconnect", () => {
      logger.info(`🔥 [meeting]: ${socket.id} 已断开`);
    });
  });

  subscribeAccountDeletionStart((userId) =>
    disconnectUserSockets(meetingNamespace, userId),
  );
  registerActiveMeetingRoomChecker(isMeetingRoomProtectedFromExpiry);
  registerMeetingLeaveHandler((request) =>
    leaveRoomByIdentity(meetingNamespace, request),
  );
  subscribeMeetingRoomClosure(({ roomId, endedBy, reason }) =>
    endMeetingRoom(meetingNamespace, roomId, endedBy, reason),
  );

  return socketServer;
}
