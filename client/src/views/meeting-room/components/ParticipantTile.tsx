import { Button } from "@/components/ui/button";
import { Pin, PinOff } from "lucide-react";
import type { ReactElement } from "react";
import { getParticipantMediaMode } from "../helpers/meeting-room";
import type { StageParticipant } from "../types";
import { ParticipantMedia } from "./participant-media";

type ParticipantTileProps = {
  participant: StageParticipant;
  isPinned: boolean;
  isSpeaking: boolean;
  isFilmstrip?: boolean;
  onActivate?: () => void;
  onTogglePin: (participantId: string) => void;
};

/**
 * 渲染无白框圆角视频画框和独立的固定入口，缩略条画框支持点击整卡切换主画面焦点。
 * @param props 成员、固定与说话状态、缩略条交互以及固定操作。
 * @returns 宫格、主画面与缩略条共用的成员画框。
 */
export default function ParticipantTile({
  participant, isPinned, isSpeaking, isFilmstrip = false, onActivate, onTogglePin,
}: ParticipantTileProps): ReactElement {
  const mode = getParticipantMediaMode(participant);
  const PinIcon = isPinned ? PinOff : Pin;
  const pinLabel = `${isPinned ? "取消固定" : "固定"} ${participant.name}`;

  return (
    <li className="meeting-room__tile" data-speaking={isSpeaking} data-mode={mode} data-filmstrip={isFilmstrip || undefined}>
      <ParticipantMedia participant={participant} />
      {onActivate && (
        <button type="button" className="meeting-room__tile-activate"
          aria-label={`将 ${participant.name} 切换到主画面`} title={pinLabel} onClick={onActivate} />
      )}
      <Button variant="outline" size="xs" pressable className="meeting-room__tile-pin"
        aria-pressed={isPinned} aria-label={`固定 ${participant.name}`} title={pinLabel}
        onClick={(event) => {
          event.stopPropagation();
          onTogglePin(participant.id);
        }}>
        <PinIcon size={11} aria-hidden="true" />
        <span className="meeting-room__tile-pin-label">{isPinned ? "已固定" : "固定"}</span>
      </Button>
    </li>
  );
}
