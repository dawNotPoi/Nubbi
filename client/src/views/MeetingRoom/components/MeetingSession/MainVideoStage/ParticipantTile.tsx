import type { ReactElement } from "react";
import type { StageParticipant } from "../../../types";
import { ParticipantMedia } from "./ParticipantMedia";
import { getParticipantMediaMode } from "./stageMedia";

type ParticipantTileVariant = "grid" | "solo" | "list-main" | "filmstrip";

type ParticipantTileProps = {
  participant: StageParticipant;
  isSpeaking: boolean;
  variant?: ParticipantTileVariant;
  onActivate?: () => void;
  activateLabel?: string;
};

/**
 * 渲染无白框圆角视频画框；支持左键单击整卡触发聚焦切换或 100% 独占放大/还原，不叠加多余浮动按钮。
 * @param props 成员、发声状态、画框位置形态及可选的点击切换回调。
 * @returns 宫格、独占主屏、列表主屏与右侧队列共用的成员画框。
 */
export function ParticipantTile({
  participant,
  isSpeaking,
  variant = "grid",
  onActivate,
  activateLabel,
}: ParticipantTileProps): ReactElement {
  const mode = getParticipantMediaMode(participant);

  return (
    <li
      className="meeting-room__tile"
      data-mode={mode}
      data-variant={variant}
      data-interactive={Boolean(onActivate) || undefined}
    >
      <ParticipantMedia participant={participant} isSpeaking={isSpeaking} />
      {onActivate && (
        <button
          type="button"
          className="meeting-room__tile-activate"
          aria-label={activateLabel || `切换 ${participant.name} 画面`}
          onClick={onActivate}
        />
      )}
    </li>
  );
}
