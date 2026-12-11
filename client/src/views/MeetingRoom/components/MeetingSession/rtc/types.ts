import type { MeetingComment } from "../../../types";
import type {
  Dispatch,
  MutableRefObject,
  SetStateAction,
} from "react";
import type { Socket } from "socket.io-client";
import type {
  MeetingSignal,
  PeerNegotiation,
  PeerStatusMap,
} from "./connectionTypes";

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
export type JoinMeetingResponse = {
  ok: boolean;
  reason?: string;
  existingPeers: string[];
  roomUsers: RoomUserInfo[];
  iceServers?: RTCIceServer[];
};

/** 同步给房间其他成员的本地媒体开关标记。 */
export type RoomMedia = {
  isVideoEnabled?: boolean;
  isAudioEnabled?: boolean;
  isScreenSharing?: boolean;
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
  retryPeer: (peerId: string) => void;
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
    media?: RoomMedia,
  ) => Promise<JoinMeetingResponse>;
  syncRoomUser: (roomId: string, media?: RoomMedia) => void;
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
  connectToPeer: (roomId: string, stream: MediaStream | null) => void;
  remoteStreams: RemoteStreamMap;
  roomUsers: RoomUserMap;
  meetingComments: MeetingComment[];
  meetingEndedAt: number;
  reconnectEpoch: number;
  localPeerId: string;
  destroyPeerConnections: () => void;
  peerStatuses: PeerStatusMap;
  retryPeer: (peerId: string) => void;
  iceWarning: string;
};

/** 注册 Socket 事件监听所需的外部引用与状态更新器。 */
export type SocketEventState = {
  clientSessionIdRef: MutableRefObject<string>;
  setTransportConnected: Dispatch<SetStateAction<boolean>>;
  socket: Socket;
  connectedRoomRef: MutableRefObject<string>;
  peerManager: PeerManager;
  setRoomUsers: Dispatch<SetStateAction<RoomUserMap>>;
  setLocalPeerId: Dispatch<SetStateAction<string>>;
  setMeetingComments: Dispatch<SetStateAction<MeetingComment[]>>;
  onMeetingEnded: () => void;
  onSocketReconnect: () => void;
};
