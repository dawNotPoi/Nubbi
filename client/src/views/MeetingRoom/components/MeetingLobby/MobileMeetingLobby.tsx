import { Button } from "@/components/ui/button";
import { Headphones, LockKeyhole, VideoOff } from "lucide-react";
import type { ReactElement } from "react";
import type { LocalMedia } from "../../hooks/useLocalMedia";
import { LobbyDeviceCard } from "./LobbyDeviceCard";

type MobileMeetingLobbyProps = {
  title: string;
  media: LocalMedia;
  preview: ReactElement;
  level: number;
  onJoin: () => void;
  onListen: () => void;
};

/**
 * 在可滚动的准备区复用设备控制卡，底部始终保留加入和仅收听两条路径。
 * @param props 会议标题、本地媒体状态、本机预览及入会操作。
 * @returns 手机端入会准备界面。
 */
export function MobileMeetingLobby({
  title,
  media,
  preview,
  level,
  onJoin,
  onListen,
}: MobileMeetingLobbyProps): ReactElement {
  const pending = media.busy.audio || media.busy.video;

  return (
    <main className="meeting-lobby-mobile">
      <div className="lobby-mobile-scroll">
        <section className="lobby-mobile-content" aria-label="入会准备">
          <h1 className="text-xl font-semibold leading-7 wrap-anywhere">{title || "会议"}</h1>
          <figure className="min-w-0">
            <div className="meeting-lobby-preview" data-live={media.video.open}>
              {preview}
              {!media.video.open && (
                <div className="lobby-camera-off">
                  <Button
                    variant="outline"
                    pressable
                    icon={<VideoOff aria-hidden="true" />}
                    loading={media.busy.video}
                    onClick={() => void media.toggle("video", true)}
                  >
                    {media.busy.video ? "等待摄像头权限…" : "开启摄像头预览"}
                  </Button>
                </div>
              )}
            </div>
            <figcaption className="mt-2 flex items-start gap-1.5 text-[13px] leading-5 text-text-muted">
              <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              预览仅自己可见，加入后才会连接会议。
            </figcaption>
          </figure>
          <div className="min-w-0 divide-y divide-border-row">
            <LobbyDeviceCard kind="audio" media={media} level={level} />
            <LobbyDeviceCard kind="video" media={media} />
            {pending && (
              <p role="status" className="pt-3 text-[13px] leading-5 text-text-muted">
                正在等待设备权限，仍可仅收听加入。
              </p>
            )}
          </div>
        </section>
      </div>
      <footer className="lobby-mobile-footer">
        <div className="mx-auto grid max-w-md grid-cols-2 gap-3">
          <Button variant="outline" icon={<Headphones aria-hidden="true" />} onClick={onListen}>
            仅收听加入
          </Button>
          <Button variant="primary" disabled={pending} onClick={onJoin}>
            加入会议
          </Button>
        </div>
      </footer>
    </main>
  );
}
