import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useEffect, useRef, type ReactElement } from "react";
import { useAudioLevel } from "../hooks/use-audio-level";
import type { LocalMedia } from "../hooks/use-local-media";
import { DesktopMeetingLobby } from "./desktop-meeting-lobby";

type MeetingLobbyProps = {
  title: string;
  media: LocalMedia;
  onJoin: () => void;
  onCancel: () => void;
};

/**
 * 渲染入会准备页，预览本地媒体并配置设备。
 * @param props 会议标题、本地媒体状态以及加入/返回操作。
 * @returns 不向其他成员发布媒体的准备界面。
 */
export function MeetingLobby({ title, media, onJoin, onCancel }: MeetingLobbyProps): ReactElement {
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

  const pending = media.busy.audio || media.busy.video;
  const preview = (
    <video ref={videoRef} autoPlay muted playsInline aria-label="本地摄像头预览"
      className={`size-full object-contain ${media.video.open ? "" : "invisible"}`} />
  );

  /** 先取消待授权请求并关闭两路设备，再进入仅收听会议。 */
  function joinListenOnly(): void {
    void media.toggle("audio", false);
    void media.toggle("video", false);
    onJoin();
  }

  if (!isMobile) {
    return <DesktopMeetingLobby title={title} media={media} preview={preview} level={level}
      onCancel={onCancel} onJoin={onJoin} onListen={joinListenOnly} />;
  }

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-canvas px-3 py-[max(16px,env(safe-area-inset-top))] sm:p-6">
      <section className="w-full max-w-3xl space-y-5 rounded-panel border border-border-row bg-surface p-4 shadow-sm sm:p-7">
        <header>
          <h1 className="text-[20px] font-semibold leading-7 tracking-[-0.015em] text-text-primary sm:text-[22px]">
            准备加入 · {title || "会议"}
          </h1>
          <p className="mt-1.5 text-[13px] leading-5 text-text-muted sm:text-sm">
            设备默认关闭。预览仅自己可见，点击加入后才连接会议。
          </p>
        </header>

        <div className="relative aspect-video overflow-hidden rounded-panel bg-bg-selected">
          {preview}
          {!media.video.open ? (
            <div className="absolute inset-0 grid place-items-center text-[14px] text-text-muted">
              摄像头已关闭
            </div>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {(["audio", "video"] as const).map((kind) => (
            <div key={kind} className="min-w-0 space-y-2">
              <Button variant="outline"
                className="w-full min-h-11 rounded-control sm:min-h-9"
                loading={media.busy[kind]}
                onClick={() => void media.toggle(kind, !media[kind].open)}
              >
                {media[kind].open ? "关闭" : "开启"}{kind === "audio" ? "麦克风" : "摄像头"}
              </Button>
              <Select
                className="w-full"
                aria-label={kind === "audio" ? "麦克风设备" : "摄像头设备"}
                placeholder="开启设备后可选择"
                value={media[kind].deviceId || undefined}
                disabled={media.busy[kind]}
                options={media.devices[kind]
                  .filter((device) => device.deviceId)
                  .map((device, index) => ({
                    value: device.deviceId,
                    label: device.label || `设备 ${index + 1}`,
                  }))}
                onValueChange={(id: string) => void media.select(kind, id)}
              />
              {kind === "audio" ? (
                <div>
                  <span className="text-xs text-text-muted">麦克风音量</span>
                  <progress aria-label="麦克风音量" className="block h-2 w-full overflow-hidden rounded-full accent-[var(--primary)]" max={100} value={level} />
                </div>
              ) : null}
              {media.errors[kind] ? (
                <Alert tone="warning" title={media.errors[kind]} />
              ) : null}
            </div>
          ))}
        </div>

        {pending ? (
          <p className="text-[13px] leading-5 text-text-muted">
            请处理浏览器权限提示；选择仅收听可忽略尚未完成的设备申请。
          </p>
        ) : null}

        <footer className="grid grid-cols-1 gap-2 pt-1 sm:flex sm:flex-wrap sm:justify-end">
          <Button variant="outline" className="min-h-11 rounded-control sm:min-h-9" onClick={onCancel}>
            返回会议列表
          </Button>
          <Button variant="outline"
            className="min-h-11 rounded-control sm:min-h-9"
            onClick={joinListenOnly}
          >
            仅收听加入
          </Button>
          <Button
            className="min-h-11 rounded-control sm:min-h-9"
            variant="primary"
            disabled={pending}
            onClick={onJoin}
          >
            加入会议
          </Button>
        </footer>
      </section>
    </main>
  );
}
