import { Button } from "@/components/ui/button";
import { Camera, CameraOff, MessageSquareText, Mic, MicOff, Monitor, PhoneOff, Users } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import type { MeetingPanels } from "../hooks/use-meeting-panels";
import type { DeviceStatus, MediaDeviceKind, MediaDevices, MediaToggleKind } from "../types";
import type { MediaSnapshot } from "../media/media-state";
import { MediaDeviceControl } from "./media-device-control";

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

type ControlActionProps = {
  label: string;
  icon: ReactNode;
  active: boolean;
  appearance?: "sharing";
  count?: { value: number; label: string; mode: "inline" | "unread" };
  busy?: boolean;
  onClick: () => void;
};

/** @param value 计数数值。@returns 超过 99 时截断的展示文本。 */
function formatControlCount(value: number): string {
  return value > 99 ? "99+" : String(value);
}

/** @param props 操作标签、开关状态和可选计数。@returns 带可读状态的控制按钮。 */
function ControlAction({ label, icon, active, appearance, count, busy, onClick }: ControlActionProps): ReactElement {
  const countText = count ? formatControlCount(count.value) : undefined;
  const isInlineCount = count?.mode === "inline";
  const isUnreadCount = count?.mode === "unread";

  return (
    <Button variant="ghost" pressable className="meeting-room__control-action"
      aria-pressed={active} data-appearance={appearance} loading={busy}
      aria-label={count ? `${label}，${count.value} ${count.label}` : label} title={label} onClick={onClick}>
      {!busy && icon}
      <span className={isInlineCount ? "meeting-room__control-label meeting-room__control-label--inline" : "meeting-room__control-label"}>
        {label}
        {isInlineCount && <span className="meeting-room__control-inline-count" aria-hidden="true">{countText}</span>}
      </span>
      {isInlineCount && (
        <span className="meeting-room__control-badge meeting-room__control-badge--mobile" aria-hidden="true">
          {countText}
        </span>
      )}
      {isUnreadCount && (
        <span className="meeting-room__control-badge" data-unread="true" aria-hidden="true">
          {countText}
        </span>
      )}
    </Button>
  );
}

/**
 * 将设备、协作与离会按区域组织，手机端收紧为紧凑图标控制。
 * @param props 媒体状态、协作面板状态及对应会议操作。
 * @returns 桌面全宽三段底栏与适配安全区的手机控制栏。
 */
export default function VideoControls({
  devices, videoStatus, audioStatus, busy, isScreenSharing, panels, participantCount, endActionLabel, ending,
  onToggleDevice, onSwitchDevice, onToggleScreenShare, onEndMeeting,
}: VideoControlsProps): ReactElement {
  const { activePanel, unreadCommentCount, togglePanel } = panels;
  const shareLabel = busy.screen ? "选择共享…" : isScreenSharing ? "停止共享" : "共享屏幕";

  return (
    <footer className="meeting-room__controls" aria-label="会议控制">
      <div className="meeting-room__control-section meeting-room__control-section--devices">
        <MediaDeviceControl deviceName="麦克风" label={audioStatus.open ? "静音" : "解除静音"}
          icon={audioStatus.open ? <Mic aria-hidden="true" /> : <MicOff data-off="true" aria-hidden="true" />}
          status={audioStatus} devices={devices.audio} busy={busy.audio}
          onToggle={() => onToggleDevice("audio", !audioStatus.open)} onSelect={(id) => onSwitchDevice("audioinput", id)} />
        <MediaDeviceControl deviceName="摄像头" label={videoStatus.open ? "关闭视频" : "开启视频"}
          icon={videoStatus.open ? <Camera aria-hidden="true" /> : <CameraOff data-off="true" aria-hidden="true" />}
          status={videoStatus} devices={devices.video} busy={busy.video}
          onToggle={() => onToggleDevice("video", !videoStatus.open)} onSelect={(id) => onSwitchDevice("videoinput", id)} />
      </div>
      <div className="meeting-room__control-section meeting-room__control-section--collaboration">
        <ControlAction label={shareLabel} icon={<Monitor aria-hidden="true" />} active={isScreenSharing}
          appearance={isScreenSharing ? "sharing" : undefined} busy={busy.screen} onClick={onToggleScreenShare} />
        <ControlAction label="成员" icon={<Users aria-hidden="true" />} active={activePanel === "participants"}
          count={{ value: participantCount, label: "位成员", mode: "inline" }} onClick={() => togglePanel("participants")} />
        <ControlAction label="聊天" icon={<MessageSquareText aria-hidden="true" />} active={activePanel === "chat"}
          count={unreadCommentCount > 0 ? { value: unreadCommentCount, label: "条未读消息", mode: "unread" } : undefined}
          onClick={() => togglePanel("chat")} />
      </div>
      <div className="meeting-room__control-section meeting-room__control-section--exit">
        <Button variant="outline" size="sm" pressable className="meeting-room__exit" loading={ending}
          aria-label={ending ? "正在处理离会请求" : endActionLabel} title={endActionLabel} onClick={onEndMeeting}>
          {!ending && <PhoneOff size={14} className="meeting-room__exit-icon" aria-hidden="true" />}
          <span className="meeting-room__control-label">{ending ? "处理中…" : endActionLabel}</span>
        </Button>
      </div>
    </footer>
  );
}
