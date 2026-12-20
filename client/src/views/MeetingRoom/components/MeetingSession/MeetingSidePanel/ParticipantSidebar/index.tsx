import type { ReactElement } from "react";
import type { StageParticipant } from "../../../../types";
import { ParticipantRow } from "./ParticipantRow";

type ParticipantSidebarProps = {
  participants: StageParticipant[];
  speakingIds: ReadonlySet<string>;
  focusedParticipantId?: string;
  canFocus: boolean;
  onSelectParticipant: (participantId: string) => void;
};

/**
 * 在桌面协作栏和手机面板中使用同一套成员状态与聚焦规则。
 * @param props 完整成员列表、说话与聚焦状态、能否聚焦及选中回调。
 * @returns 当前参会成员列表。
 */
export default function ParticipantSidebar({
  participants,
  speakingIds,
  focusedParticipantId,
  canFocus,
  onSelectParticipant,
}: ParticipantSidebarProps): ReactElement {
  return (
    <ul className="meeting-room__member-list" aria-label="参会成员">
      {participants.map((participant) => (
        <ParticipantRow
          key={participant.id}
          participant={participant}
          speaking={speakingIds.has(participant.id)}
          focused={canFocus && participant.id === focusedParticipantId}
          canFocus={canFocus}
          onSelectParticipant={onSelectParticipant}
        />
      ))}
    </ul>
  );
}
