import { getApiBaseUrl } from "@/utils/env";
import {
  useCallback,
  useRef,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from "react";
import type { Socket } from "socket.io-client";
import { MEETING_EVENTS } from "../rtc/events";
import { requestAcknowledgement } from "../rtc/requestAcknowledgement";
import type {
  EndMeetingResponse,
  JoinMeetingResponse,
  LeaveRoomOptions,
  PeerManager,
  RoomAttempt,
  RoomMedia,
  RoomUserMap,
  SendMeetingCommentResponse,
  SocketActions,
} from "../rtc/types";

type UseSocketActionsInput = {
  socketRef: MutableRefObject<Socket | null>;
  attemptRef: MutableRefObject<RoomAttempt | null>;
  authTokenRef: MutableRefObject<string>;
  setLocalPeerId: Dispatch<SetStateAction<string>>;
  setRoomUsers: Dispatch<SetStateAction<RoomUserMap>>;
  peerManager: PeerManager;
};

const PING_TIMEOUT_MS = 4_000;

/**
 * 构建不带旧房间数据的失败结果。
 * @param reason 入会失败原因。
 * @returns 空成员快照与失败原因。
 */
function failedJoin(reason: string): JoinMeetingResponse {
  return { ok: false, reason, existingPeers: [], roomUsers: [] };
}

/**
 * 封装带超时与断线保护的会议信令操作、显式离会（含 keepalive 兜底）及只读心跳测速。
 * @param input 信令引用、鉴权令牌缓存及成员状态更新器。
 * @returns 加入、离会、同步媒体、发送评论、结束会议及往返测速操作。
 */
export function useSocketActions({
  socketRef,
  attemptRef,
  authTokenRef,
  setLocalPeerId,
  setRoomUsers,
  peerManager,
}: UseSocketActionsInput): SocketActions {
  // 页面首次入会时才分配身份，重新握手、手动重试和设备变化都不能重置计数。
  const pageRef = useRef({ clientSessionId: "", lastAttemptId: 0 });

  /**
   * 在发包前清空本地引用，迟到的确认和推送不能复活已离开的席位。
   * @param roomId 需要离开的房间。
   * @param options 关页时补发定向 HTTP 请求，入会超时保留信令供手动重试。
   * @returns 无返回值。
   */
  const leaveRoom = useCallback(
    (roomId: string, options?: LeaveRoomOptions): void => {
      const attempt = attemptRef.current;
      if (attempt && roomId !== attempt.identity.roomId) return;
      const socket = socketRef.current;
      attemptRef.current = null;
      peerManager.destroyAllPeers();
      setRoomUsers({});

      const identities = attempt ? [attempt.identity] : [];
      if (attempt?.previousIdentity) identities.push(attempt.previousIdentity);
      if (attempt && socket?.connected && socket.id === attempt.peerId) {
        for (const identity of identities) {
          socket.emit(MEETING_EVENTS.LEAVE, identity);
        }
      }
      if (options?.disconnect !== false) socket?.disconnect();
      if (!attempt || !options?.keepalive) return;

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (authTokenRef.current) {
        headers.Authorization = `Bearer ${authTokenRef.current}`;
      }
      for (const identity of identities) {
        try {
          void fetch(`${getApiBaseUrl()}/meeting/leave`, {
            method: "POST",
            keepalive: true,
            credentials: authTokenRef.current ? "omit" : "include",
            headers,
            body: JSON.stringify({ ...identity, peerId: attempt.peerId }),
          }).catch(() => undefined);
        } catch {
          // 关闭页面时浏览器可能已不允许再创建请求，连接断开后服务端仍会清理。
        }
      }
    },
    [attemptRef, authTokenRef, peerManager, setRoomUsers, socketRef],
  );

  /**
   * 每次真正发出入会请求时分配新代次。仅当前连接和当前请求能消费确认。
   * @param roomId 目标会议。
   * @param accessToken 本人的入会凭证。
   * @param media 当前完整媒体开关，作为本次入会的版本 0。
   * @returns 当前入会结果，过期确认不会修改房间或媒体状态。
   */
  const joinRoom = useCallback(
    async (
      roomId: string,
      accessToken: string,
      media: RoomMedia,
    ): Promise<JoinMeetingResponse> => {
      if (!roomId || !accessToken) return failedJoin("INVALID_PAYLOAD");
      const socket = socketRef.current;
      if (!socket?.connected || !socket.id) return failedJoin("DISCONNECTED");

      const page = pageRef.current;
      if (!page.clientSessionId) page.clientSessionId = crypto.randomUUID();
      const identity = {
        roomId,
        clientSessionId: page.clientSessionId,
        attemptId: ++page.lastAttemptId,
      };
      const attempt: RoomAttempt = {
        identity,
        peerId: socket.id,
        joined: false,
        media,
        mediaRevision: 0,
      };
      const previous = attemptRef.current;
      if (previous?.peerId === socket.id && previous.identity.roomId === roomId) {
        // 只保留上次已确认的身份。尚未确认的请求可能已登记，先定向取消再发起新请求。
        attempt.previousIdentity = previous.joined
          ? previous.identity
          : previous.previousIdentity;
        if (!previous.joined) socket.emit(MEETING_EVENTS.LEAVE, previous.identity);
      }
      attemptRef.current = attempt;
      const response = await requestAcknowledgement<JoinMeetingResponse>(
        socket,
        MEETING_EVENTS.JOIN,
        { ...identity, accessToken, media },
      );
      if (
        attemptRef.current !== attempt ||
        socketRef.current !== socket ||
        !socket.connected ||
        socket.id !== attempt.peerId
      ) {
        return failedJoin("DISCONNECTED");
      }

      if (!response.ok) {
        leaveRoom(roomId, {
          disconnect: false,
          keepalive: response.reason === "TIMEOUT",
        });
        return failedJoin(response.reason);
      }
      const result = response.value;
      if (!result.ok) {
        leaveRoom(roomId, { disconnect: false });
        return result;
      }
      if (result.attemptId !== identity.attemptId) {
        leaveRoom(roomId, { disconnect: false });
        return failedJoin("JOIN_CANCELLED");
      }

      const users = attempt.pendingMembers ?? result.roomUsers;
      attempt.joined = true;
      attempt.previousIdentity = undefined;
      attempt.pendingMembers = undefined;
      setLocalPeerId(attempt.peerId);
      setRoomUsers(Object.fromEntries(users.map((user) => [user.peerId, user])));
      peerManager.configure(result.iceServers);
      peerManager.reconcile(users.map((user) => user.peerId));
      return result;
    },
    [
      attemptRef,
      leaveRoom,
      peerManager,
      setLocalPeerId,
      setRoomUsers,
      socketRef,
    ],
  );

  /**
   * 仅在开关变化时上报完整快照，切换设备但开关不变时无需更新成员表。
   * @param roomId 已确认加入的房间。
   * @param media 最新的本地媒体开关。
   * @returns 无返回值。
   */
  const syncRoomUser = useCallback(
    (roomId: string, media: RoomMedia): void => {
      const attempt = attemptRef.current;
      const socket = socketRef.current;
      if (!attempt?.joined || roomId !== attempt.identity.roomId) return;
      if (!socket?.connected || socket.id !== attempt.peerId) return;
      if (
        attempt.media.isAudioEnabled === media.isAudioEnabled &&
        attempt.media.isVideoEnabled === media.isVideoEnabled &&
        attempt.media.isScreenSharing === media.isScreenSharing
      ) return;
      attempt.media = media;
      socket.emit(MEETING_EVENTS.MEDIA_SYNC, {
        ...attempt.identity,
        mediaRevision: ++attempt.mediaRevision,
        media,
      });
    },
    [attemptRef, socketRef],
  );

  const sendMeetingComment = useCallback(
    async (
      roomId: string,
      content: string,
    ): Promise<SendMeetingCommentResponse> => {
      if (!content.trim()) return { ok: false, reason: "INVALID_PAYLOAD" };
      const response =
        await requestAcknowledgement<SendMeetingCommentResponse>(
          socketRef.current,
          MEETING_EVENTS.COMMENT_SEND,
          { roomId, content },
        );
      return response.ok
        ? response.value
        : { ok: false, reason: response.reason };
    },
    [socketRef],
  );

  const endMeeting = useCallback(
    async (roomId: string): Promise<EndMeetingResponse> => {
      const response = await requestAcknowledgement<EndMeetingResponse>(
        socketRef.current,
        MEETING_EVENTS.END,
        { roomId },
      );
      return response.ok
        ? response.value
        : { ok: false, reason: response.reason };
    },
    [socketRef],
  );

  const pingRoom = useCallback(async (): Promise<number | null> => {
    const startedAt = performance.now();
    const response = await requestAcknowledgement<{ ok: boolean }>(
      socketRef.current,
      MEETING_EVENTS.PING,
      {},
      PING_TIMEOUT_MS,
    );
    if (!response.ok || !response.value.ok) return null;
    return Math.max(1, Math.round(performance.now() - startedAt));
  }, [socketRef]);

  return {
    joinRoom,
    leaveRoom,
    syncRoomUser,
    sendMeetingComment,
    endMeeting,
    pingRoom,
  };
}
