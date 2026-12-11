import { useEffect } from "react";
import { useAudioLevel } from "../../hooks/useAudioLevel";
import type { StageParticipant } from "../../types";

const SPEAKING_THRESHOLD = 20;

type ParticipantSpeakingMonitorProps = {
  participant: StageParticipant;
  onSpeakingChange: (participantId: string, speaking: boolean) => void;
};

/**
 * 每位成员只检测一次音量，在说话状态变化时通知舞台和成员列表。
 * @param props 成员麦克风状态与检测结果的接收方。
 * @returns 空节点；检测器不创建媒体播放器。
 */
export function ParticipantSpeakingMonitor({
  participant,
  onSpeakingChange,
}: ParticipantSpeakingMonitorProps): null {
  const { id, stream, isAudioEnabled } = participant;
  const speaking =
    useAudioLevel(stream?.getAudioTracks()[0], isAudioEnabled) >
    SPEAKING_THRESHOLD;

  useEffect(() => {
    if (!speaking) return;
    onSpeakingChange(id, true);
    return () => onSpeakingChange(id, false);
  }, [id, onSpeakingChange, speaking]);

  return null;
}
