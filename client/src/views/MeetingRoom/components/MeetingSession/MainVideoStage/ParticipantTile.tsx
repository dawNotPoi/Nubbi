import type { CSSProperties, ReactElement } from "react";
import type { StageParticipant } from "../../../types";
import { ParticipantMedia, type SelfSharePreview } from "./ParticipantMedia";
import { getParticipantMediaMode } from "./stageMedia";

type ParticipantTileVariant = "grid" | "solo" | "list-main" | "filmstrip";

type ParticipantTileProps = {
  participant: StageParticipant;
  isSpeaking: boolean;
  variant: ParticipantTileVariant;
  style?: CSSProperties;
  selfSharePreview?: SelfSharePreview;
  onActivate?: () => void;
  activateLabel?: string;
};

/**
 * 按画框位置提供整卡放大、还原或切换主屏操作，不可操作的单人画面不渲染点击层。
 * @param props 成员、发声状态、画框位置形态及可选的点击切换回调。
 * @returns 宫格、独占主屏、演讲者主屏与顶部小窗共用的成员画框。
 */
export function ParticipantTile({
  participant,
  isSpeaking,
  variant,
  style,
  selfSharePreview,
  onActivate,
  activateLabel,
}: ParticipantTileProps): ReactElement {
  const mode =
    selfSharePreview && !selfSharePreview.shown
      ? "placeholder"
      : getParticipantMediaMode(participant);

  return (
    <li
      className="meeting-room__tile"
      style={style}
      data-mode={mode}
      data-variant={variant}
      data-speaking={isSpeaking || undefined}
      data-interactive={Boolean(onActivate) || undefined}
    >
      <ParticipantMedia
        participant={participant}
        isSpeaking={isSpeaking}
        mode={mode}
        selfSharePreview={selfSharePreview}
      />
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
