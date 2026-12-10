import Image from "@/components/ui/image";
import { Mic, MicOff } from "lucide-react";
import { useEffect, useRef, type ReactElement } from "react";
import { getParticipantMediaMode } from "../helpers/meeting-room";
import type { StageParticipant } from "../types";

type ParticipantMediaProps = {
  participant: StageParticipant;
};

type ParticipantAvatarProps = {
  participant: StageParticipant;
};

const AVATAR_TONES = ["blue", "teal", "slate", "violet"] as const;
type AvatarTone = (typeof AVATAR_TONES)[number];

/**
 * 按成员标识稳定映射到低饱和 Clarity 色组，避免重渲染时头像跳色。
 * @param seed 成员唯一标识或姓名。
 * @returns 头像色组名称。
 */
function getAvatarTone(seed: string): AvatarTone {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

/**
 * 在视频画框和成员列表中复用头像，缺少图片时按成员稳定分配柔和色调并显示姓名首字。
 * @param props 头像所属成员。
 * @returns 紧邻姓名的装饰头像。
 */
export function ParticipantAvatar({ participant }: ParticipantAvatarProps): ReactElement {
  const tone = participant.avatarSrc ? undefined : getAvatarTone(participant.id || participant.name);

  return (
    <span className="meeting-room__avatar" data-tone={tone} aria-hidden="true">
      {participant.avatarSrc
        ? <Image key={participant.avatarSrc} src={participant.avatarSrc} alt="" />
        : Array.from(participant.name)[0]?.toUpperCase()}
    </span>
  );
}

/**
 * 展示成员的静音视频或头像占位，轨道播放独立于画面布局。
 * @param props 当前成员的媒体轨道与显示状态。
 * @returns 始终静音的视频画面及左下角只读姓名状态徽章。
 */
export function ParticipantMedia({ participant }: ParticipantMediaProps): ReactElement {
  const videoRef = useRef<HTMLVideoElement>(null);
  const { stream } = participant;
  const mode = getParticipantMediaMode(participant);
  const hasVideo = mode !== "placeholder";
  const isMirrored = Boolean(hasVideo && participant.isLocal && !participant.isScreenSharing);
  const MicIcon = participant.isAudioEnabled ? Mic : MicOff;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
    return () => { video.srcObject = null; };
  }, [hasVideo, stream]);

  return (
    <div className="meeting-room__media" data-mode={mode} data-mirrored={isMirrored}>
      {hasVideo ? (
        <video ref={videoRef} muted playsInline autoPlay className="meeting-room__video" />
      ) : (
        <div className="meeting-room__media-placeholder">
          <ParticipantAvatar participant={participant} />
          <span className="meeting-room__media-status">
            {participant.isScreenSharing ? "正在连接共享画面…" : "摄像头已关闭"}
          </span>
        </div>
      )}
      <div className="meeting-room__nameplate">
        <MicIcon size={12} data-off={!participant.isAudioEnabled} role="img"
          aria-label={participant.isAudioEnabled ? "麦克风开启" : "麦克风关闭"} />
        <span className="meeting-room__participant-name" title={participant.name}>{participant.name}</span>
        {participant.isLocal && <span className="meeting-room__self-label">我</span>}
        {participant.isScreenSharing && <span className="meeting-room__share-label">共享中</span>}
      </div>
    </div>
  );
}
