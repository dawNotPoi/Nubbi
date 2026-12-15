import { useEffect, useRef, type ReactElement } from "react";
import type { StageParticipant } from "../../../types";
import { ParticipantAvatar } from "../ParticipantAvatar";
import { ParticipantRttBadge } from "../ParticipantRttBadge";
import { SpeakingMicIcon } from "../SpeakingMicIcon";
import { getParticipantMediaMode } from "./stageMedia";

type ParticipantMediaProps = {
  participant: StageParticipant;
  isSpeaking: boolean;
};

/**
 * 展示成员的静音视频或圆形头像占位，并在左下角只读名牌内呈现动态麦克风状态。
 * @param props 当前成员的媒体轨道、显示状态及发声状态。
 * @returns 始终静音的视频画面或关镜头头像与左下角名牌。
 */
export function ParticipantMedia({
  participant,
  isSpeaking,
}: ParticipantMediaProps): ReactElement {
  const videoRef = useRef<HTMLVideoElement>(null);
  const { stream } = participant;
  const mode = getParticipantMediaMode(participant);
  const hasVideo = mode !== "placeholder";
  const isMirrored = Boolean(
    hasVideo && participant.isLocal && !participant.isScreenSharing,
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
    return () => {
      video.srcObject = null;
    };
  }, [hasVideo, stream]);

  return (
    <div
      className="meeting-room__media"
      data-mode={mode}
      data-mirrored={isMirrored}
    >
      {hasVideo ? (
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          className="meeting-room__video"
        />
      ) : (
        <div className="meeting-room__media-placeholder">
          <ParticipantAvatar participant={participant} speaking={isSpeaking} />
          {participant.isScreenSharing && (
            <span className="meeting-room__media-status">
              正在连接共享画面…
            </span>
          )}
        </div>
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
        {participant.isLocal && (
          <span className="meeting-room__self-label">我</span>
        )}
        {participant.isScreenSharing && (
          <span className="meeting-room__share-label">共享中</span>
        )}
        <ParticipantRttBadge
          participantId={participant.id}
          isLocal={participant.isLocal}
        />
      </div>
    </div>
  );
}
