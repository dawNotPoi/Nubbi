import { Mic, MicOff } from "lucide-react";
import type { CSSProperties, ReactElement } from "react";

type SpeakingMicIconProps = {
  isAudioEnabled: boolean;
  isSpeaking: boolean;
  size?: number;
};

/**
 * 渲染会中统一的麦克风状态指示器：闭麦为红色斜杠图标，开麦发声为动态绿色声波条，静默开麦为常态麦克风图标。
 * @param props 麦克风开关状态、说话状态与目标图标尺寸。
 * @returns 对应状态的麦克风图标或动态声波元素。
 */
export function SpeakingMicIcon({
  isAudioEnabled,
  isSpeaking,
  size = 13,
}: SpeakingMicIconProps): ReactElement {
  if (!isAudioEnabled) {
    return (
      <MicOff
        size={size}
        data-off="true"
        role="img"
        aria-label="麦克风关闭"
      />
    );
  }

  if (isSpeaking) {
    return (
      <span
        className="meeting-room__mic-wave"
        role="img"
        aria-label="正在说话"
        style={{ "--meeting-mic-size": `${size}px` } as CSSProperties}
      >
        <i aria-hidden="true" />
        <i aria-hidden="true" />
        <i aria-hidden="true" />
        <i aria-hidden="true" />
      </span>
    );
  }

  return (
    <Mic
      size={size}
      data-active="true"
      role="img"
      aria-label="麦克风开启"
    />
  );
}
