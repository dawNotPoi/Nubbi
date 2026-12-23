import type { MediaSnapshot } from "../../../media/mediaState";
import type { DeviceStatus, MediaDeviceKind, MediaDevices, MediaToggleKind } from "../../../types";
import type { MeetingPanels } from "../hooks/useMeetingPanels";

/** 两端控制栏共享的会中状态和操作，设备选择和开关分开处理。 */
export type VideoControlsProps = {
  isMobile: boolean;
  devices: MediaDevices;
  videoStatus: DeviceStatus;
  audioStatus: DeviceStatus;
  busy: MediaSnapshot["busy"];
  isScreenSharing: boolean;
  panels: MeetingPanels;
  participantCount: number;
  endActionLabel: string;
  ending: boolean;
  onToggleDevice: (kind: MediaToggleKind, enabled: boolean) => void;
  onSwitchDevice: (kind: MediaDeviceKind, deviceId: string) => void;
  onToggleScreenShare: () => void;
  onEndMeeting: () => void;
};
