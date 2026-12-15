import type {
  Dispatch,
  MutableRefObject,
  SetStateAction,
} from "react";
import type { Socket } from "socket.io-client";
import type { MeetingComment } from "../../../types";
import type {
  MeetingSignal,
  PeerNegotiation,
} from "./connectionTypes";
import type { MeetingEndedReason } from "./events";

/** 房间内参会成员与媒体状态快照。 */
export type RoomUserInfo = {
  peerId: string;
  userId: string;
  roomId: string;
  name: string;
  image: string;
  isVideoEnabled: boolean;
  isAudioEnabled: boolean;
  /** 可选的展示标记，不改变成员权限。 */
  isScreenSharing?: boolean;
};

/** 加入会议房间的确认响应结构。 */
export type JoinMeetingResponse =
  | {
      ok: true;
      attemptId: number;
      existingPeers: string[];
      roomUsers: RoomUserInfo[];
      iceServers: RTCIceServer[];
    }
  | { ok: false; reason: string; existingPeers: []; roomUsers: [] };

/** 同步给房间其他成员的本地媒体开关标记。 */
export type RoomMedia = {
  isVideoEnabled: boolean;
  isAudioEnabled: boolean;
  isScreenSharing: boolean;
};

/** 与连接 ID 一起标识一次入会，同一页面的各次请求按代次区分。 */
type RoomAttemptIdentity = {
  roomId: string;
  clientSessionId: string;
  attemptId: number;
};

/** 每次入会独立持有确认状态、最新待应用快照和媒体版本，重连时整体替换。 */
export type RoomAttempt = {
  identity: RoomAttemptIdentity;
  /** 原连接重新确认失败时，连同本页仍可能在线的旧席位一起注销。 */
  previousIdentity?: RoomAttemptIdentity;
  peerId: string;
  joined: boolean;
  pendingMembers?: RoomUserInfo[];
  media: RoomMedia;
  mediaRevision: number;
};

/** 关页或确认超时可补发定向 HTTP 请求。默认同时断开底层连接。 */
export type LeaveRoomOptions = {
  keepalive?: boolean;
  disconnect?: boolean;
};

/** 发送会议聊天的确认响应结构。 */
export type SendMeetingCommentResponse = {
  ok: boolean;
  reason?: string;
  comment?: MeetingComment;
};

/** 主持人结束会议的确认响应结构。 */
export type EndMeetingResponse = {
  ok: boolean;
  reason?: string;
};

/** 按 Socket 连接 ID 索引的成员映射表。 */
export type RoomUserMap = Record<string, RoomUserInfo>;

/** 按 Socket 连接 ID 索引的远端媒体流映射表。 */
export type RemoteStreamMap = Record<string, MediaStream>;

/** 暴露给信令层协调 P2P 生命周期的稳定接口。 */
export type PeerManager = {
  configure: (servers: RTCIceServer[]) => void;
  reconcile: (peerIds: string[]) => void;
  acceptSession: (
    session: PeerNegotiation,
    iceServers?: RTCIceServer[],
  ) => void;
  suspend: () => void;
  updateLocalStream: (stream: MediaStream | null) => void;
  removePeer: (peerId: string) => void;
  acceptSignal: (data: MeetingSignal) => void;
  destroyAllPeers: () => void;
};

/** 客户端可调用的受保护信令写操作与只读心跳测速接口。 */
export type SocketActions = {
  joinRoom: (
    roomId: string,
    accessToken: string,
    media: RoomMedia,
  ) => Promise<JoinMeetingResponse>;
  leaveRoom: (roomId: string, options?: LeaveRoomOptions) => void;
  syncRoomUser: (roomId: string, media: RoomMedia) => void;
  sendMeetingComment: (
    roomId: string,
    content: string,
  ) => Promise<SendMeetingCommentResponse>;
  endMeeting: (roomId: string) => Promise<EndMeetingResponse>;
  pingRoom: () => Promise<number | null>;
};

/** P2P 连接总控 Hook 对外暴露的会话状态与操作。 */
export type UseP2PConnectionResult = SocketActions & {
  transportConnected: boolean;
  reconnect: () => void;
  updateLocalStream: (stream: MediaStream | null) => void;
  remoteStreams: RemoteStreamMap;
  roomUsers: RoomUserMap;
  meetingComments: MeetingComment[];
  meetingEndedAt: number;
  meetingEndReason: MeetingEndedReason | null;
  sessionReplacedAt: number;
  reconnectEpoch: number;
  localPeerId: string;
  destroyPeerConnections: () => void;
};

/** 注册 Socket 事件监听所需的外部引用与状态更新器。 */
export type SocketEventState = {
  attemptRef: MutableRefObject<RoomAttempt | null>;
  setTransportConnected: Dispatch<SetStateAction<boolean>>;
  socket: Socket;
  peerManager: PeerManager;
  setRoomUsers: Dispatch<SetStateAction<RoomUserMap>>;
  setLocalPeerId: Dispatch<SetStateAction<string>>;
  setMeetingComments: Dispatch<SetStateAction<MeetingComment[]>>;
  onMeetingEnded: (reason?: MeetingEndedReason) => void;
  onSessionReplaced: () => void;
  onSocketReconnect: () => void;
};
