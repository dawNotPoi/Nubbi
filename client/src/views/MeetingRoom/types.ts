export type MediaDeviceKind = "audioinput" | "videoinput";

export type MediaToggleKind = "audio" | "video";

export type DeviceStatus = {
  open: boolean;
  deviceId: string;
};

/** 已经过身份验证的会议入口参数，不包含设备权限。 */
export type MeetingRoomProps = {
  meetingTitle?: string;
  meetingHostId?: string;
  meetingStartTime?: string | number | Date;
  meetingAccessToken: string;
  onAccessRejected: () => void;
};

export type MediaDevices = {
  audio: MediaDeviceInfo[];
  video: MediaDeviceInfo[];
};

export type VideoRoomUser = {
  peerId: string;
  userId: string;
  roomId: string;
  name: string;
  image: string;
  isVideoEnabled: boolean;
  isAudioEnabled: boolean;
  /** 缺失表示未共享，兼容旧成员快照。 */
  isScreenSharing?: boolean;
};

export type StageParticipant = {
  id: string;
  /** 账户稳定标识，用于无自定义头像时稳定分配柔和底色。 */
  userId?: string;
  name: string;
  avatarSrc?: string;
  stream: MediaStream | null;
  isVideoEnabled: boolean;
  isAudioEnabled: boolean;
  isScreenSharing?: boolean;
  isLocal?: boolean;
};

/** 写入是否成功不能由网络连接状态推测；未确认结果必须由用户核对。 */
export type CommentSendOutcome = {
  status: "sent" | "failed" | "uncertain";
  message: string;
};

export type MeetingComment = {
  _id: string;
  roomId: string;
  meetingId: string;
  content: string;
  userId: string;
  name: string;
  avatar: string;
  createdAt: string;
  updatedAt: string;
};
