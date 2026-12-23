import { useIsMobile } from "@/hooks/useIsMobile";
import { authClient } from "@/lib/auth/auth-client";
import { useEffect, useRef, type ReactElement } from "react";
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
 * 为双端准备页提供本人资料与本机预览，沿用会议室持有的媒体流。
 * @param props 会议标题、本地媒体状态以及加入操作。
 * @returns 不向其他成员发布媒体的独立准备界面。
 */
export default function MeetingLobby({ title, media, onJoin }: MeetingLobbyProps): ReactElement {
  const isMobile = useIsMobile();
  const { data: session } = authClient.useSession();
  const user = session?.user
    ? {
        name: session.user.name,
        avatarSrc: session.user.image ?? undefined,
        userId: session.user.id,
      }
    : undefined;
  const videoRef = useRef<HTMLVideoElement>(null);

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
      className={media.video.open ? "size-full object-cover -scale-x-100" : "size-full invisible"}
    />
  );

  /**
   * 取消待授权请求并关闭两路设备后，跳过等待直接加入会议。
   * @returns 无返回值。
   */
  function skipPendingAndJoin(): void {
    void media.toggle("audio", false);
    void media.toggle("video", false);
    onJoin();
  }

  const LobbyView = isMobile ? MobileMeetingLobby : DesktopMeetingLobby;
  return (
    <LobbyView
      title={title}
      user={user}
      media={media}
      preview={preview}
      pending={media.busy.audio || media.busy.video}
      onJoin={onJoin}
      onSkipPending={skipPendingAndJoin}
    />
  );
}
