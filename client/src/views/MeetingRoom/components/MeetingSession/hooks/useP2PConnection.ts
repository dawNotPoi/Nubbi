import { authClient } from "@/lib/auth/auth-client";
import { isCurrentSession, requireSession } from "@/lib/auth/auth-navigation";
import { ensureAuthCredential } from "@/lib/auth/authorized-fetch";
import { getSocketBaseUrl } from "@/utils/env";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { io, type Socket } from "socket.io-client";
import type { MeetingComment } from "../../../types";
import type { MeetingEndedReason } from "../rtc/events";
import { registerMeetingSocketEvents } from "../rtc/socketEvents";
import type {
  RemoteStreamMap,
  RoomAttempt,
  RoomUserMap,
  UseP2PConnectionResult,
} from "../rtc/types";
import { usePeerManager } from "./usePeerManager";
import { useSocketActions } from "./useSocketActions";

export type { RoomUserInfo } from "../rtc/types";

/** 会议室专属 Socket.IO 命名空间地址（底层握手路径保持默认 `/socket.io`）。 */
const MEETING_SOCKET_URL = `${getSocketBaseUrl()}/meeting`;

/**
 * 管理会中专属 `/meeting` Socket.IO 连接、P2P 媒体协调与实时会话状态；卸载时统一释放连接。
 * @returns 信令会话、远端媒体流和会议操作集合。
 */
const useP2PConnection = (): UseP2PConnectionResult => {
  const { data: session } = authClient.useSession();
  const ownerId = session?.user.id;
  const sessionId = session?.session.id;
  const socketRef = useRef<Socket | null>(null);
  const attemptRef = useRef<RoomAttempt | null>(null);
  const authTokenRef = useRef("");
  const [remoteStreams, setRemoteStreams] = useState<RemoteStreamMap>({});
  const [roomUsers, setRoomUsers] = useState<RoomUserMap>({});
  const [localPeerId, setLocalPeerId] = useState("");
  const [meetingComments, setMeetingComments] = useState<MeetingComment[]>([]);
  const [meetingEndedAt, setMeetingEndedAt] = useState(0);
  const [meetingEndReason, setMeetingEndReason] =
    useState<MeetingEndedReason | null>(null);
  const [sessionReplacedAt, setSessionReplacedAt] = useState(0);
  const [reconnectEpoch, setReconnectEpoch] = useState(0);
  const [transportConnected, setTransportConnected] = useState(false);
  const getSocket = useCallback(() => socketRef.current, []);
  const peerManager = usePeerManager({
    getSocket,
    setRemoteStreams,
  });

  /** 重试只更换连接和入会代次，保留本页标识以便服务端回收旧席位。 */
  const reconnect = useCallback((): void => {
    attemptRef.current = null;
    peerManager.destroyAllPeers();
    socketRef.current?.disconnect().connect();
  }, [peerManager]);

  const socketActions = useSocketActions({
    socketRef,
    attemptRef,
    authTokenRef,
    setLocalPeerId,
    setRoomUsers,
    peerManager,
  });

  const destroyPeerConnections = useCallback((): void => {
    peerManager.destroyAllPeers();
    attemptRef.current = null;
    setRoomUsers({});
    setMeetingComments([]);
  }, [peerManager]);

  const handleMeetingEnded = useCallback((reason?: MeetingEndedReason): void => {
    setMeetingEndReason(reason ?? "host_ended");
    setMeetingEndedAt(Date.now());
  }, []);

  const handleSessionReplaced = useCallback((): void => {
    setSessionReplacedAt(Date.now());
  }, []);

  const handleSocketReconnect = useCallback((): void => {
    setReconnectEpoch((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!ownerId || !sessionId) return;
    const authSession = requireSession();
    const socket = io(MEETING_SOCKET_URL, {
      withCredentials: true,
      auth: (callback) => {
        void ensureAuthCredential()
          .then((credential) => {
            const valid =
              credential &&
              isCurrentSession(authSession) &&
              credential.authSession.user.id === authSession.user.id &&
              credential.authSession.session.id === authSession.session.id;
            authTokenRef.current = valid ? credential.token : "";
            callback(valid ? { token: credential.token } : {});
          })
          .catch(() => {
            authTokenRef.current = "";
            callback({});
          });
      },
    });
    socketRef.current = socket;

    const cleanupSocket = registerMeetingSocketEvents({
      attemptRef,
      setTransportConnected,
      socket,
      peerManager,
      setRoomUsers,
      setLocalPeerId,
      setMeetingComments,
      onMeetingEnded: handleMeetingEnded,
      onSessionReplaced: handleSessionReplaced,
      onSocketReconnect: handleSocketReconnect,
    });
    return () => {
      cleanupSocket();
      authTokenRef.current = "";
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [
    ownerId,
    sessionId,
    handleMeetingEnded,
    handleSessionReplaced,
    handleSocketReconnect,
    peerManager,
  ]);

  return {
    transportConnected,
    reconnect,
    ...socketActions,
    updateLocalStream: peerManager.updateLocalStream,
    remoteStreams,
    roomUsers,
    meetingComments,
    meetingEndedAt,
    meetingEndReason,
    sessionReplacedAt,
    reconnectEpoch,
    localPeerId,
    destroyPeerConnections,
  };
};

export default useP2PConnection;
