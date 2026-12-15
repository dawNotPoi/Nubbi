import type { Namespace, Socket } from "socket.io";
import { registerMeetingLifecycleEvents } from "./lifecycle-events";
import { registerMeetingMembershipEvents } from "./membership-events";
import { registerPeerNegotiation } from "./peer-negotiation";

/**
 * 为已通过鉴权的会议命名空间连接注册成员、媒体协商与生命周期事件。
 * @param meetingNamespace 会议专属 `/meeting` 命名空间。
 * @param socket 已认证连接。
 * @returns 无返回值。
 */
export function registerMeetingSocketHandlers(
  meetingNamespace: Namespace,
  socket: Socket,
): void {
  registerMeetingMembershipEvents(meetingNamespace, socket);
  registerPeerNegotiation(meetingNamespace, socket);
  registerMeetingLifecycleEvents(meetingNamespace, socket);
}

export default registerMeetingSocketHandlers;
