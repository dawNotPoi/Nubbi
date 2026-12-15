import { Camera, CameraOff, Monitor } from "lucide-react";
import type { ReactElement } from "react";
import type { StageParticipant } from "../../../../types";
import { ParticipantAvatar } from "../../ParticipantAvatar";
import { ParticipantRttBadge } from "../../ParticipantRttBadge";
import { SpeakingMicIcon } from "../../SpeakingMicIcon";

type ParticipantRowProps = {
  participant: StageParticipant;
  speaking: boolean;
  focused: boolean;
  canFocus: boolean;
  onSelectParticipant: (participantId: string) => void;
};

/**
 * 渲染单行参会成员：展示头像、姓名、本机/共享标签与麦克风/镜头状态；允许聚焦时整行支持点击切换舞台焦点。
 * @param props 成员信息、发言与聚焦状态、是否可点击聚焦及选择回调。
 * @returns 成员列表行。
 */
export function ParticipantRow({
  participant,
  speaking,
  focused,
  canFocus,
  onSelectParticipant,
}: ParticipantRowProps): ReactElement {
  const { name, isLocal, isAudioEnabled, isVideoEnabled, isScreenSharing } =
    participant;
  const VideoIcon = isScreenSharing
    ? Monitor
    : isVideoEnabled
      ? Camera
      : CameraOff;
  const videoLabel = isScreenSharing
    ? "正在共享屏幕"
    : isVideoEnabled
      ? "摄像头开启"
      : "摄像头关闭";

  const content = (
    <>
      <span className="meeting-room__member-avatar">
        <ParticipantAvatar participant={participant} />
      </span>
      <span className="meeting-room__participant-name" title={name}>
        {name}
      </span>
      {isLocal && <span className="meeting-room__self-label">我</span>}
      {isScreenSharing && (
        <span className="meeting-room__share-label">共享中</span>
      )}
      <div className="meeting-room__member-status">
        <ParticipantRttBadge
          participantId={participant.id}
          isLocal={isLocal}
        />
        <SpeakingMicIcon
          isAudioEnabled={isAudioEnabled}
          isSpeaking={speaking}
          size={14}
        />
        <VideoIcon
          size={14}
          role="img"
          aria-label={videoLabel}
          data-sharing={isScreenSharing || undefined}
          data-off={(!isVideoEnabled && !isScreenSharing) || undefined}
        />
      </div>
    </>
  );

  return (
    <li
      className="meeting-room__member-row"
      data-focused={focused || undefined}
      data-focusable={canFocus || undefined}
    >
      {canFocus ? (
        <button
          type="button"
          className="meeting-room__member-trigger"
          aria-pressed={focused}
          aria-label={`聚焦 ${name} 的画面`}
          onClick={() => onSelectParticipant(participant.id)}
        >
          {content}
        </button>
      ) : (
        <div className="meeting-room__member-content">{content}</div>
      )}
    </li>
  );
}
