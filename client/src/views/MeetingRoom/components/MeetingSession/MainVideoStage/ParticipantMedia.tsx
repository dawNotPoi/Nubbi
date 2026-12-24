import { Button } from "@/components/ui/button";
import { Eye, EyeOff, ScreenShare } from "lucide-react";
import { useEffect, useRef, type MouseEvent, type ReactElement } from "react";
import type { StageParticipant } from "../../../types";
import { ParticipantAvatar } from "../ParticipantAvatar";
import { ParticipantRttBadge } from "../ParticipantRttBadge";
import { SpeakingMicIcon } from "../SpeakingMicIcon";
import type { ParticipantMediaMode } from "./stageMedia";

/** 只控制本机主画面的共享预览，不接触对外发送的共享轨道。 */
export type SelfSharePreview = {
  shown: boolean;
  toggle: () => void;
};

type ParticipantMediaProps = {
  participant: StageParticipant;
  isSpeaking: boolean;
  mode: ParticipantMediaMode;
  selfSharePreview?: SelfSharePreview;
};

/**
 * 展示成员的静音视频或圆形头像占位，并在左下角只读名牌内呈现动态麦克风状态。
 * @param props 当前成员的媒体轨道、显示状态及发声状态。
 * @returns 始终静音的视频画面或关镜头头像与左下角名牌。
 */
export function ParticipantMedia({
  participant,
  isSpeaking,
  mode,
  selfSharePreview,
}: ParticipantMediaProps): ReactElement {
  const videoRef = useRef<HTMLVideoElement>(null);
  const { stream } = participant;
  const hasVideo = mode !== "placeholder";
  const isMirrored = Boolean(hasVideo && participant.isLocal && !participant.isScreenSharing);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
    return () => {
      video.srcObject = null;
    };
  }, [hasVideo, stream]);

  /**
   * 预览开关在整卡点击层之上，切换时保留当前放大和聚焦状态。
   * @param event 预览按钮事件。
   * @returns 无返回值。
   */
  function togglePreview(event: MouseEvent<HTMLButtonElement>): void {
    event.stopPropagation();
    selfSharePreview?.toggle();
  }

  return (
    <div className="meeting-room__media" data-mode={mode} data-mirrored={isMirrored}>
      {selfSharePreview && !selfSharePreview.shown ? (
        <div className="meeting-room__share-notice">
          <div className="meeting-room__share-heading">
            <span className="meeting-room__share-icon">
              <ScreenShare size={26} aria-hidden="true" />
            </span>
            <strong>你正在共享屏幕</strong>
          </div>
          <p>已默认隐藏本机共享画面以防画面递归，其他成员可正常查看</p>
          <Button
            variant="outline"
            size="sm"
            pressable
            className="meeting-room__show-preview"
            onClick={togglePreview}
          >
            <Eye size={16} aria-hidden="true" />
            展开预览
          </Button>
        </div>
      ) : hasVideo ? (
        <video ref={videoRef} muted playsInline autoPlay className="meeting-room__video" />
      ) : (
        <div className="meeting-room__media-placeholder">
          <ParticipantAvatar participant={participant} speaking={isSpeaking} />
          {participant.isScreenSharing && (
            <span className="meeting-room__media-status">正在连接共享画面…</span>
          )}
        </div>
      )}
      {selfSharePreview?.shown && (
        <Button
          variant="ghost"
          size={null}
          pressable
          className="meeting-room__stage-action meeting-room__hide-preview"
          onClick={togglePreview}
        >
          <EyeOff size={14} aria-hidden="true" />
          隐藏预览
        </Button>
      )}
      <div className="meeting-room__nameplate">
        <SpeakingMicIcon
          isAudioEnabled={participant.isAudioEnabled}
          isSpeaking={isSpeaking}
          size={12}
        />
        <span className="meeting-room__participant-name" title={participant.name}>
          {participant.name}
        </span>
        {participant.isLocal && <span className="meeting-room__self-label">我</span>}
        {participant.isScreenSharing && <span className="meeting-room__share-label">共享中</span>}
        <ParticipantRttBadge participantId={participant.id} isLocal={participant.isLocal} />
      </div>
    </div>
  );
}
