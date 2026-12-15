import type {
  MeetingCommentInfo,
  MeetingJoinFailureReason,
} from "@/controller/meeting/types";
import type { MeetingIceServer } from "@/services/meeting/ice-configuration";

export type RoomUserInfo = {
  peerId: string;
  userId: string;
  roomId: string;
  name: string;
  image: string;
  isVideoEnabled: boolean;
  isAudioEnabled: boolean;
  /** 仅用于客户端选择展示画面，不用于鉴权。 */
  isScreenSharing?: boolean;
};

/** 确认时回传代次，避免过期入会结果覆盖重连后的状态。 */
export type JoinMeetingResponse =
  | {
      ok: true;
      attemptId: number;
      iceServers: MeetingIceServer[];
      existingPeers: string[];
      roomUsers: RoomUserInfo[];
    }
  | {
      ok: false;
      reason:
        | MeetingJoinFailureReason
        | "INVALID_PAYLOAD"
        | "UNAUTHORIZED"
        | "JOIN_CANCELLED"
        | "JOIN_TIMEOUT"
        | "JOIN_FAILED";
      existingPeers: [];
      roomUsers: [];
    };

export type MeetingActionResponse = {
  ok: boolean;
  reason?: string;
};

export type MeetingCommentResponse = MeetingActionResponse & {
  comment?: MeetingCommentInfo;
};
