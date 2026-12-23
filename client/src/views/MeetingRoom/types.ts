/** 枚举入会前可选择的音频和视频输入设备。 */
export type MediaDeviceKind = "audioinput" | "videoinput";

/** 会议中可独立开关的媒体通道。 */
export type MediaToggleKind = "audio" | "video";

/** 记录当前通道是否开启及选中的设备标识。 */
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

/** 按音频和视频分类的浏览器可用输入设备。 */
export type MediaDevices = {
  audio: MediaDeviceInfo[];
  video: MediaDeviceInfo[];
};

/** 远端参会者的连接标识、展示信息和媒体状态。 */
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

/** 舞台展示的本地或远端参会者，用于排列视频和屏幕共享。 */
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
