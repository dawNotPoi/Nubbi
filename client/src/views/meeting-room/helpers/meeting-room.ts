import type { MutableRefObject } from "react";
import type { StageParticipant } from "../types";

/** 成员画框呈现模式：关镜头占位、人像摄像头或屏幕共享。 */
export type ParticipantMediaMode = "placeholder" | "video" | "share";

/**
 * 判断成员当前是否存在未结束且已开启的视频轨道，用于区分画面呈现模式。
 * @param participant 舞台成员的媒体状态与流信息。
 * @returns 对应的画面呈现模式。
 */
export function getParticipantMediaMode(participant: StageParticipant): ParticipantMediaMode {
  const hasVideo = participant.isVideoEnabled && Boolean(
    participant.stream?.getVideoTracks().some((track) => track.readyState !== "ended"),
  );
  if (!hasVideo) return "placeholder";
  return participant.isScreenSharing ? "share" : "video";
}

/**
 * 判断媒体流中是否包含至少一条视频轨道。
 * @param stream 待检测的媒体流对象。
 * @returns 是否存在视频轨道。
 */
export const hasVideoTrack = (stream: MediaStream | null): boolean =>
  Boolean(stream?.getVideoTracks().length);

/**
 * 将入会失败原因码转换为面向用户的中文提示文案。
 * @param reason 服务端或连接层返回的错误原因标识。
 * @returns 对应的中文错误提示。
 */
export const getJoinErrorMessage = (reason?: string): string => {
  if (reason === "TIMEOUT" || reason === "JOIN_TIMEOUT") return "加入会议超时，请检查网络后重试。";
  if (reason === "DISCONNECTED") return "网络已断开，连接恢复后将重新加入。";
  if (reason === "MEETING_ENDED") return "会议已结束";
  if (reason === "MEETING_NOT_FOUND") return "会议房间不存在";
  if (reason === "INVALID_ACCESS") return "入会凭证已失效，请重新验证";
  return "加入会议失败，请重新验证";
};

/**
 * 先清空再重新绑定视频元素的媒体流，避免切流后画面停留在旧帧。
 * @param videoRef 目标视频元素的引用。
 * @param stream 需要绑定的媒体流。
 * @returns 无返回值。
 */
export const attachMediaStream = (
  videoRef: MutableRefObject<HTMLVideoElement | null>,
  stream: MediaStream,
): void => {
  if (!videoRef.current) return;
  videoRef.current.srcObject = null;
  videoRef.current.srcObject = stream;
};
