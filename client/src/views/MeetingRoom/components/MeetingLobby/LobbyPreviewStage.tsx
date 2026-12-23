import { Button } from "@/components/ui/button";
import { LoaderCircle, VideoOff } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactElement, type RefObject } from "react";
import { useAudioLevel } from "../../hooks/useAudioLevel";
import { getLobbyAvatar, LOBBY_DEVICES, type LobbyViewProps } from "./lobby";

type LobbyPreviewStageProps = Pick<LobbyViewProps, "media" | "preview" | "user">;

type HaloRef = RefObject<HTMLSpanElement | null>;

const METER_PEAKS = [0.58, 1, 0.76];

/**
 * 头像与电平条共用一份麦克风采样，电平变化只重绘此叶子组件。
 * @param props 当前麦克风音轨与关镜头时显示的头像光环。
 * @returns 带实时读数的三段输入电平。
 */
function LobbyMicMeter({
  track,
  haloRef,
}: {
  track?: MediaStreamTrack;
  haloRef: HaloRef;
}): ReactElement {
  const level = useAudioLevel(track, true);
  // 无输入时保留可辨的三条短柱，避免和省略号混淆。
  const amplitude = 0.38 + (level / 100) * 0.62;

  // 关镜头时光环会重新挂载，即使采样值没变也需要同步一次。
  useEffect(() => {
    haloRef.current?.style.setProperty("--lobby-voice-level", String(level / 100));
  });

  return (
    <span
      className="lobby-input-meter"
      role="meter"
      aria-label="麦克风输入电平"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={level}
    >
      {METER_PEAKS.map((peak) => (
        <span key={peak} style={{ transform: `scaleY(${peak * amplitude})` }} />
      ))}
    </span>
  );
}

/**
 * 只记录加载失败的地址，账号更换头像后可以立即展示新图片。
 * @param props 本人资料与开麦时用于同步音量的光环引用。
 * @returns 圆形头像、姓名首字或关镜头图标。
 */
function LobbyAvatar({
  user,
  haloRef,
}: Pick<LobbyViewProps, "user"> & { haloRef?: HaloRef }): ReactElement {
  const [failedSrc, setFailedSrc] = useState("");
  const avatar = getLobbyAvatar(user);
  const showImage = avatar?.src && avatar.src !== failedSrc;

  return (
    <span className="lobby-avatar" data-tone={showImage ? undefined : avatar?.tone} aria-hidden="true">
      {showImage ? (
        <img src={avatar.src} alt="" onError={() => setFailedSrc(avatar.src)} />
      ) : (
        avatar?.initial ?? <VideoOff className="size-6" strokeWidth={1.75} />
      )}
      {haloRef && <span className="lobby-avatar-halo" ref={haloRef} />}
    </span>
  );
}

/**
 * 将快捷预览与设备开关分为同级热区，点击麦克风不会触发摄像头授权。
 * @param props 本机媒体、静音预览元素与本人资料。
 * @returns 入会前的本地取景框及悬浮设备控制区。
 */
export function LobbyPreviewStage({
  media,
  preview,
  user,
}: LobbyPreviewStageProps): ReactElement {
  const haloRef = useRef<HTMLSpanElement>(null);
  const cameraBusy = media.busy.video;

  return (
    <div className="meeting-lobby-preview" data-live={media.video.open}>
      {preview}
      {!media.video.open && (
        <button
          type="button"
          className="lobby-camera-trigger"
          title={cameraBusy ? undefined : "点击开启摄像头"}
          aria-label={cameraBusy ? "正在请求摄像头权限" : "开启摄像头"}
          aria-busy={cameraBusy}
          disabled={cameraBusy}
          onClick={() => void media.toggle("video", true)}
        >
          <LobbyAvatar user={user} haloRef={media.audio.open ? haloRef : undefined} />
          <span>{cameraBusy ? "正在请求摄像头权限…" : "摄像头未开启"}</span>
        </button>
      )}
      <div className="lobby-preview-dock" role="group" aria-label="音视频设备">
        {LOBBY_DEVICES.map(({ kind, name, Icon, OffIcon }, index) => {
          const { open } = media[kind];
          const busy = media.busy[kind];
          const DeviceIcon = open ? Icon : OffIcon;
          const label = `${open ? "关闭" : "开启"}${name}`;
          return (
            <Fragment key={kind}>
              {index > 0 && <span className="lobby-dock-divider" aria-hidden="true" />}
              <Button
                variant="ghost"
                className="lobby-device-button"
                aria-label={busy ? `正在请求${name}权限` : label}
                aria-pressed={open}
                aria-busy={busy}
                disabled={busy}
                onClick={() => void media.toggle(kind, !open)}
              >
                {busy ? (
                  <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />
                ) : (
                  <DeviceIcon aria-hidden="true" />
                )}
                {busy ? "请求中…" : label}
                {kind === "audio" && open && !busy && (
                  <LobbyMicMeter track={media.stream.getAudioTracks()[0]} haloRef={haloRef} />
                )}
              </Button>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
