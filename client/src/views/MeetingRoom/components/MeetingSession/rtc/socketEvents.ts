import type { MeetingSignal, PeerNegotiation } from "./connectionTypes";
import {
  MEETING_EVENTS,
  type MeetingCommentsPayload,
  type MeetingEndedPayload,
  type MeetingKickedPayload,
} from "./events";
import type { RoomUserInfo, SocketEventState } from "./types";

/** 定向协商和信令必须属于同一页面的当前入会请求。 */
type SignalRecipient = { clientSessionId: string; attemptId: number };

/**
 * 将成员数组转换为以 peerId 为键的映射表。
 * @param users 服务端成员快照列表。
 * @returns 按连接身份索引的成员表。
 */
function toRoomUsersMap(users: RoomUserInfo[]): Record<string, RoomUserInfo> {
  return users.reduce<Record<string, RoomUserInfo>>((result, user) => {
    result[user.peerId] = user;
    return result;
  }, {});
}

/**
 * 注册精简后的会议 Socket.IO 监听并在卸载时统一清理。
 * @param state 当前会话的状态发布器和媒体协调器。
 * @returns 取消监听并释放连接的清理函数。
 */
export function registerMeetingSocketEvents({
  attemptRef,
  setTransportConnected,
  socket,
  peerManager,
  setRoomUsers,
  setLocalPeerId,
  setMeetingComments,
  onMeetingEnded,
  onSessionReplaced,
  onSocketReconnect,
}: SocketEventState): () => void {
  let hasConnected = false;
  let replaced = false;

  /**
   * 传输连接建立后按当前入会状态继续房间流程。
   * @returns 无返回值。
   */
  const handleConnect = (): void => {
    if (replaced) return;
    setTransportConnected(true);
    setLocalPeerId(socket.id || "");
    if (hasConnected) onSocketReconnect();
    else hasConnected = true;
  };

  /**
   * 断线即退出策略下，本机断链立即清空失效的远端 Peer 与成员表；
   * 本地媒体流保持不变，待网络恢复后由上层自动重新走 meeting:join 入会。
   */
  const handleDisconnect = (): void => {
    attemptRef.current = null;
    setTransportConnected(false);
    peerManager.destroyAllPeers();
    setRoomUsers({});
  };

  /**
   * 成员广播可能先于入会确认到达，只暂存包含本连接的最新快照。
   * @param users 服务端完整成员表。
   * @returns 无返回值。
   */
  const handleMembers = (users: RoomUserInfo[]): void => {
    const attempt = attemptRef.current;
    if (!attempt || socket.id !== attempt.peerId) return;
    const includesSelf = users.some(
      (user) => user.peerId === attempt.peerId && user.roomId === attempt.identity.roomId,
    );
    if (!includesSelf) return;
    if (!attempt.joined) {
      attempt.pendingMembers = users;
      return;
    }
    setRoomUsers(toRoomUsersMap(users));
    peerManager.reconcile(users.map((user) => user.peerId));
  };

  /**
   * 同一页面重连时页面标识不变，仍需按本次入会代次隔离协商和信令。
   * @param data 接收方的页面标识与入会代次。
   * @returns 推送是否属于本连接的当前请求。
   */
  const isCurrentAttempt = (data: SignalRecipient): boolean => {
    const attempt = attemptRef.current;
    return Boolean(
      attempt &&
      attempt.peerId === socket.id &&
      attempt.identity.clientSessionId === data.clientSessionId &&
      attempt.identity.attemptId === data.attemptId,
    );
  };

  /** 过滤本页上一次入会迟到的信令。 */
  const handleSignal = (data: MeetingSignal & SignalRecipient): void => {
    if (!isCurrentAttempt(data)) return;
    peerManager.acceptSignal(data);
  };

  /** 服务端分配的连接代次只交给本次入会的媒体协调器。 */
  const handlePeerSession = (
    data: SignalRecipient & { session: PeerNegotiation; iceServers: RTCIceServer[] },
  ): void => {
    if (isCurrentAttempt(data)) {
      peerManager.acceptSession(data.session, data.iceServers);
    }
  };

  /**
   * 仅在本轮入会仍有效时处理服务端推送的评论。
   * @param payload 收到的评论列表。
   * @returns 无返回值。
   */
  const handleComments = (payload: MeetingCommentsPayload): void => {
    if (!attemptRef.current) return;
    const incoming = payload?.comments ?? [];
    if (incoming.length === 0) return;
    setMeetingComments((previous) =>
      Array.from(
        new Map([...previous, ...incoming].map((comment) => [comment._id, comment])).values(),
      ).sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    );
  };

  /**
   * 忽略其他会议或已过期会话的结束通知。
   * @param payload 结束事件携带的会议标识。
   * @returns 无返回值。
   */
  const handleMeetingEnded = (payload?: MeetingEndedPayload): void => {
    const attempt = attemptRef.current;
    if (!attempt || (payload && payload.roomId !== attempt.identity.roomId)) return;
    attemptRef.current = null;
    peerManager.destroyAllPeers();
    setRoomUsers({});
    setMeetingComments([]);
    onMeetingEnded(payload?.reason);
  };

  /** 保持原有单席位通知语义，忽略不属于当前房间的通知。 */
  const handleKicked = (payload: MeetingKickedPayload): void => {
    if (payload.roomId !== attemptRef.current?.identity.roomId) return;
    replaced = true;
    attemptRef.current = null;
    peerManager.destroyAllPeers();
    setRoomUsers({});
    setMeetingComments([]);
    // 显式断开底层连接，禁用 Socket.IO 自动重连以免与新端互相顶替。
    socket.disconnect();
    onSessionReplaced();
  };

  socket.on("connect", handleConnect);
  socket.on("disconnect", handleDisconnect);
  socket.on("connect_error", handleDisconnect);
  socket.on(MEETING_EVENTS.MEMBERS, handleMembers);
  socket.on(MEETING_EVENTS.RTC_SIGNAL, handleSignal);
  socket.on(MEETING_EVENTS.RTC_SESSION, handlePeerSession);
  socket.on(MEETING_EVENTS.COMMENTS, handleComments);
  socket.on(MEETING_EVENTS.ENDED, handleMeetingEnded);
  socket.on(MEETING_EVENTS.KICKED, handleKicked);

  return (): void => {
    attemptRef.current = null;
    peerManager.destroyAllPeers();
    socket.off("connect", handleConnect);
    socket.off("disconnect", handleDisconnect);
    socket.off("connect_error", handleDisconnect);
    socket.off(MEETING_EVENTS.MEMBERS, handleMembers);
    socket.off(MEETING_EVENTS.RTC_SIGNAL, handleSignal);
    socket.off(MEETING_EVENTS.RTC_SESSION, handlePeerSession);
    socket.off(MEETING_EVENTS.COMMENTS, handleComments);
    socket.off(MEETING_EVENTS.ENDED, handleMeetingEnded);
    socket.off(MEETING_EVENTS.KICKED, handleKicked);
    socket.disconnect();
  };
}
