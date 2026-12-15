import logger from "@/common/logger";
import { findRealtimeMeetingComments } from "@/controller/meeting/realtime";
import type { Socket } from "socket.io";
import { MEETING_EVENTS } from "./events";
import { getRoomSession } from "./room-state";

/**
 * 历史评论只交给发起读取的入会会话，同一连接重新入会后丢弃旧结果。
 * @param socket 已入会连接。
 * @param roomId 会议 ID。
 * @returns 无返回值。
 */
export function publishCommentSnapshot(socket: Socket, roomId: string): void {
  const session = getRoomSession(socket.id);
  if (session?.roomId !== roomId) return;
  void findRealtimeMeetingComments(roomId)
    .then((comments) => {
      if (socket.connected && getRoomSession(socket.id) === session) {
        socket.emit(MEETING_EVENTS.COMMENTS, {
          mode: "snapshot",
          comments,
        });
      }
    })
    .catch(() =>
      logger.warn("会议评论同步失败", { roomId, socketId: socket.id }),
    );
}
