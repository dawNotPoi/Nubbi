import { Button } from "@/components/ui/button";
import { Camera, CameraOff, Mic, MicOff, Monitor, Pin, PinOff, X } from "lucide-react";
import type { ReactElement } from "react";
import type { StageParticipant } from "../types";
import { ParticipantAvatar } from "./participant-media";

type ParticipantSidebarProps = {
  participants: StageParticipant[];
  speakingIds: ReadonlySet<string>;
  pinnedParticipantId?: string;
  onClose?: () => void;
  onSelectParticipant: (participantId: string) => void;
};

type ParticipantRowProps = {
  participant: StageParticipant;
  speaking: boolean;
  pinned: boolean;
  onSelectParticipant: ParticipantSidebarProps["onSelectParticipant"];
};

/** @param props 成员简况与固定操作。@returns 无视频播放器的紧凑成员行。 */
function ParticipantRow({ participant, speaking, pinned, onSelectParticipant }: ParticipantRowProps): ReactElement {
  const { name, isLocal, isAudioEnabled, isVideoEnabled, isScreenSharing } = participant;
  const MicIcon = isAudioEnabled ? Mic : MicOff;
  const VideoIcon = isScreenSharing ? Monitor : isVideoEnabled ? Camera : CameraOff;
  const videoLabel = isScreenSharing ? "正在共享屏幕" : isVideoEnabled ? "摄像头开启" : "摄像头关闭";
  const PinIcon = pinned ? PinOff : Pin;

  return (
    <li className="meeting-room__member-row" data-pinned={pinned}>
      <span className="meeting-room__member-avatar">
        <ParticipantAvatar participant={participant} />
        {speaking && <span className="meeting-room__speaking-dot" role="img" aria-label="正在说话" />}
      </span>
      <span className="meeting-room__participant-name" title={name}>{name}</span>
      {isLocal && <span className="meeting-room__self-label">我</span>}
      {isScreenSharing && <span className="meeting-room__share-label">共享中</span>}
      <div className="meeting-room__member-actions">
        <div className="meeting-room__member-status">
          <MicIcon size={14} role="img" aria-label={isAudioEnabled ? "麦克风开启" : "麦克风关闭"}
            data-active={isAudioEnabled || undefined} data-off={!isAudioEnabled || undefined} />
          <VideoIcon size={14} role="img" aria-label={videoLabel}
            data-sharing={isScreenSharing || undefined} data-off={(!isVideoEnabled && !isScreenSharing) || undefined} />
        </div>
        <Button variant="ghost" size="icon-xs" pressable className="meeting-room__member-pin"
          aria-pressed={pinned} aria-label={`固定 ${name}`}
          title={`${pinned ? "取消固定" : "固定"} ${name}`} onClick={() => onSelectParticipant(participant.id)}>
          <PinIcon size={13} aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}

/**
 * 成员列表在桌面嵌入协作栏，手机端提供带独立关闭入口的底部浮层。
 * @param props 完整成员列表、说话与固定状态，以及可选的手机关闭操作。
 * @returns 成员状态列表或独立成员浮层。
 */
export default function ParticipantSidebar({ participants, speakingIds, pinnedParticipantId, onClose, onSelectParticipant }: ParticipantSidebarProps): ReactElement {
  const list = (
    <ul className="meeting-room__member-list" aria-label="参会成员">
      {participants.map((participant) => (
        <ParticipantRow key={participant.id} participant={participant} speaking={speakingIds.has(participant.id)}
          pinned={participant.id === pinnedParticipantId} onSelectParticipant={onSelectParticipant} />
      ))}
    </ul>
  );

  return onClose ? (
    <aside className="meeting-room__mobile-panel meeting-room__mobile-panel--participants" aria-label="参会成员">
      <header className="meeting-room__mobile-panel-header">
        <h2>参会成员 · {participants.length}</h2>
        <Button variant="ghost" size="icon" pressable aria-label="关闭成员列表" onClick={onClose}>
          <X aria-hidden="true" />
        </Button>
      </header>
      {list}
    </aside>
  ) : list;
}
