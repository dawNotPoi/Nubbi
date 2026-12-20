import { useIsMobile } from "@/hooks/useIsMobile";
import { useEffect, useRef, type ReactElement } from "react";
import { useAudioLevel } from "../../hooks/useAudioLevel";
import type { LocalMedia } from "../../hooks/useLocalMedia";
import { DesktopMeetingLobby } from "./DesktopMeetingLobby";
import { MobileMeetingLobby } from "./MobileMeetingLobby";
import "./style.css";

type MeetingLobbyProps = {
  title: string;
  media: LocalMedia;
  onJoin: () => void;
};

/**
 * 渲染入会准备页，预览本地媒体并配置设备，按平台分发桌面双栏或手机视图。
 * @param props 会议标题、本地媒体状态以及加入操作。
 * @returns 不向其他成员发布媒体的独立准备界面。
 */
export default function MeetingLobby({ title, media, onJoin }: MeetingLobbyProps): ReactElement {
  const isMobile = useIsMobile();
  const videoRef = useRef<HTMLVideoElement>(null);
  const level = useAudioLevel(media.stream.getAudioTracks()[0], media.audio.open);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = media.stream;
    void video.play().catch(() => undefined);
    return () => {
      video.srcObject = null;
    };
  }, [media.stream, media.revision, isMobile]);

  const preview = (
    <video
      ref={videoRef}
      autoPlay
      muted
      playsInline
      aria-label="本地摄像头预览"
      className={`size-full object-contain ${media.video.open ? "" : "invisible"}`}
    />
  );

  /**
   * 取消待授权请求并关闭两路设备后，以仅收听模式加入会议。
   * @returns 无返回值。
   */
  function joinListenOnly(): void {
    void media.toggle("audio", false);
    void media.toggle("video", false);
    onJoin();
  }

  if (!isMobile) {
    return (
      <DesktopMeetingLobby
        title={title}
        media={media}
        preview={preview}
        level={level}
        onJoin={onJoin}
        onListen={joinListenOnly}
      />
    );
  }

  return (
    <MobileMeetingLobby
      title={title}
      media={media}
      preview={preview}
      level={level}
      onJoin={onJoin}
      onListen={joinListenOnly}
    />
  );
}
