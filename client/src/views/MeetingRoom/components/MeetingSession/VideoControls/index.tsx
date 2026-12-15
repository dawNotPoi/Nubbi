import { Button } from "@/components/ui/button";
import {
  Camera,
  CameraOff,
  MessageSquareText,
  Mic,
  MicOff,
  Monitor,
  PhoneOff,
  Users,
} from "lucide-react";
import type { ReactElement } from "react";
import type { MeetingPanels } from "../hooks/useMeetingPanels";
import type { MediaSnapshot } from "../../../media/mediaState";
import type {
  DeviceStatus,
  MediaDeviceKind,
  MediaDevices,
  MediaToggleKind,
} from "../../../types";
import { ControlActionButton } from "./ControlActionButton";
import { MediaDeviceControl } from "./MediaDeviceControl";

type VideoControlsProps = {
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

/**
 * 聚合并导出底部三段式控制栏组件：组合设备控制区、协作控制区与离会按钮。
 * @param props 媒体状态、协作面板状态及对应会议操作。
 * @returns 桌面全宽三段底栏与适配安全区的手机控制栏。
 */
export default function VideoControls({
  devices,
  videoStatus,
  audioStatus,
  busy,
  isScreenSharing,
  panels,
  participantCount,
  endActionLabel,
  ending,
  onToggleDevice,
  onSwitchDevice,
  onToggleScreenShare,
  onEndMeeting,
}: VideoControlsProps): ReactElement {
  const { activePanel, unreadCommentCount, togglePanel } = panels;
  const shareLabel = busy.screen
    ? "选择共享…"
    : isScreenSharing
      ? "停止共享"
      : "共享屏幕";

  return (
    <footer className="meeting-room__controls" aria-label="会议控制">
      <div className="meeting-room__control-section meeting-room__control-section--devices">
        <MediaDeviceControl
          deviceName="麦克风"
          label={audioStatus.open ? "静音" : "解除静音"}
          icon={
            audioStatus.open ? (
              <Mic aria-hidden="true" />
            ) : (
              <MicOff data-off="true" aria-hidden="true" />
            )
          }
          status={audioStatus}
          devices={devices.audio}
          busy={busy.audio}
          onToggle={() => onToggleDevice("audio", !audioStatus.open)}
          onSelect={(id) => onSwitchDevice("audioinput", id)}
        />
        <MediaDeviceControl
          deviceName="摄像头"
          label={videoStatus.open ? "关闭视频" : "开启视频"}
          icon={
            videoStatus.open ? (
              <Camera aria-hidden="true" />
            ) : (
              <CameraOff data-off="true" aria-hidden="true" />
            )
          }
          status={videoStatus}
          devices={devices.video}
          busy={busy.video}
          onToggle={() => onToggleDevice("video", !videoStatus.open)}
          onSelect={(id) => onSwitchDevice("videoinput", id)}
        />
      </div>
      <div className="meeting-room__control-section meeting-room__control-section--collaboration">
        <ControlActionButton
          label={shareLabel}
          icon={<Monitor aria-hidden="true" />}
          active={isScreenSharing}
          appearance={isScreenSharing ? "sharing" : undefined}
          busy={busy.screen}
          onClick={onToggleScreenShare}
        />
        <ControlActionButton
          label="成员"
          icon={<Users aria-hidden="true" />}
          active={activePanel === "participants"}
          count={{ value: participantCount, label: "位成员", mode: "inline" }}
          onClick={() => togglePanel("participants")}
        />
        <ControlActionButton
          label="聊天"
          icon={<MessageSquareText aria-hidden="true" />}
          active={activePanel === "chat"}
          count={
            unreadCommentCount > 0
              ? {
                  value: unreadCommentCount,
                  label: "条未读消息",
                  mode: "unread",
                }
              : undefined
          }
          onClick={() => togglePanel("chat")}
        />
      </div>
      <div className="meeting-room__control-section meeting-room__control-section--exit">
        <Button
          variant="outline"
          size="sm"
          pressable
          className="meeting-room__exit"
          loading={ending}
          aria-label={ending ? "正在处理离会请求" : endActionLabel}
          title={endActionLabel}
          onClick={onEndMeeting}
        >
          {!ending && (
            <PhoneOff
              size={14}
              className="meeting-room__exit-icon"
              aria-hidden="true"
            />
          )}
          <span className="meeting-room__control-label">
            {ending ? "处理中…" : endActionLabel}
          </span>
        </Button>
      </div>
    </footer>
  );
}
