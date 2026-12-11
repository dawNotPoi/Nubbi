import type { StageParticipant } from "../../../types";

/** 成员画框呈现模式：关镜头占位、人像摄像头或屏幕共享。 */
export type ParticipantMediaMode = "placeholder" | "video" | "share";

/**
 * 判断成员当前是否存在未结束且已开启的视频轨道，用于区分画面呈现模式。
 * @param participant 舞台成员的媒体状态与流信息。
 * @returns 对应的画面呈现模式。
 */
export function getParticipantMediaMode(
  participant: StageParticipant,
): ParticipantMediaMode {
  const hasVideo =
    participant.isVideoEnabled &&
    Boolean(
      participant.stream
        ?.getVideoTracks()
        .some((track) => track.readyState !== "ended"),
    );
  if (!hasVideo) return "placeholder";
  return participant.isScreenSharing ? "share" : "video";
}
