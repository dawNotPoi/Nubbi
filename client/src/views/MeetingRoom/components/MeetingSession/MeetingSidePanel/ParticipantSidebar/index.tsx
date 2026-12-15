import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import type { ReactElement } from "react";
import type { StageParticipant } from "../../../../types";
import { ParticipantRow } from "./ParticipantRow";

type ParticipantSidebarProps = {
  participants: StageParticipant[];
  speakingIds: ReadonlySet<string>;
  focusedParticipantId?: string;
  canFocus: boolean;
  onClose?: () => void;
  onSelectParticipant: (participantId: string) => void;
};

/**
 * 聚合并导出成员列表组件：桌面嵌入协作栏，手机端提供带独立关闭入口的底部浮层。
 * @param props 完整成员列表、说话与聚焦状态、是否允许点击聚焦以及可选的手机关闭操作。
 * @returns 成员状态列表或独立成员浮层。
 */
export default function ParticipantSidebar({
  participants,
  speakingIds,
  focusedParticipantId,
  canFocus,
  onClose,
  onSelectParticipant,
}: ParticipantSidebarProps): ReactElement {
  const list = (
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

  return onClose ? (
    <aside
      className="meeting-room__mobile-panel meeting-room__mobile-panel--participants"
      aria-label="参会成员"
    >
      <header className="meeting-room__mobile-panel-header">
        <h2>参会成员 · {participants.length}</h2>
        <Button
          variant="ghost"
          size="icon"
          pressable
          aria-label="关闭成员列表"
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </Button>
      </header>
      {list}
    </aside>
  ) : (
    list
  );
}
