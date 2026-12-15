import type { ReactElement } from "react";
import type { StageParticipant } from "../../../types";
import { ParticipantAvatar } from "../ParticipantAvatar";
import { ParticipantRttBadge } from "../ParticipantRttBadge";
import { SpeakingMicIcon } from "../SpeakingMicIcon";

type AudioAvatarStageProps = {
  participants: StageParticipant[];
  speakingIds: ReadonlySet<string>;
};

/**
 * 全员未开启视频且无屏幕共享时，在纯白画布中央呈现无方框大圆形头像水平居中队列。
 * @param props 全部参会成员及当前正在发声的成员集合。
 * @returns 自适应折行的纯语音大头像阵列。
 */
export function AudioAvatarStage({
  participants,
  speakingIds,
}: AudioAvatarStageProps): ReactElement {
  return (
    <div className="meeting-room__audio-stage-scroll">
      <ul className="meeting-room__audio-stage" aria-label="语音参会成员">
        {participants.map((participant) => {
          const isSpeaking = speakingIds.has(participant.id);
          return (
            <li
              key={participant.id}
              className="meeting-room__audio-member"
              data-speaking={isSpeaking || undefined}
            >
              <ParticipantAvatar
                participant={participant}
                speaking={isSpeaking}
              />
              <div className="meeting-room__audio-pill">
                <SpeakingMicIcon
                  isAudioEnabled={participant.isAudioEnabled}
                  isSpeaking={isSpeaking}
                  size={13}
                />
                <span
                  className="meeting-room__participant-name"
                  title={participant.name}
                >
                  {participant.name}
                </span>
                {participant.isLocal && (
                  <span className="meeting-room__self-label">我</span>
                )}
                <ParticipantRttBadge
                  participantId={participant.id}
                  isLocal={participant.isLocal}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
