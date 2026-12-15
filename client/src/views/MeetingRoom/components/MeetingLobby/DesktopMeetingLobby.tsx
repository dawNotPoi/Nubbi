import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Headphones,
  LoaderCircle,
  LockKeyhole,
  VideoOff,
} from "lucide-react";
import type { ReactElement } from "react";
import type { LocalMedia } from "../../hooks/useLocalMedia";
import { LobbyDeviceCard } from "./LobbyDeviceCard";
import "./style.css";

type DesktopMeetingLobbyProps = {
  title: string;
  media: LocalMedia;
  preview: ReactElement;
  level: number;
  onJoin: () => void;
  onListen: () => void;
};

/**
 * 将本机预览与入会操作并排展示在独立全视口页面中，设备状态由会议入口统一持有。
 * @param props 会议名称、本机画面和电平，以及加入与仅收听操作。
 * @returns 桌面会议准备页。
 */
export function DesktopMeetingLobby({
  title,
  media,
  preview,
  level,
  onJoin,
  onListen,
}: DesktopMeetingLobbyProps): ReactElement {
  const pending = media.busy.audio || media.busy.video;
  return (
    <div className="meeting-lobby-desktop">
      <main className="meeting-lobby-layout">
        <figure className="m-0 min-w-0">
          <div className="meeting-lobby-preview" data-live={media.video.open}>
            {preview}
            {!media.video.open && (
              <div className="lobby-camera-off">
                <button
                  type="button"
                  className="lobby-camera-trigger"
                  disabled={media.busy.video}
                  aria-busy={media.busy.video}
                  aria-label={
                    media.busy.video ? "正在等待摄像头权限" : "开启摄像头预览"
                  }
                  onClick={() => void media.toggle("video", true)}
                >
                  <span className="lobby-camera-symbol" aria-hidden="true">
                    {media.busy.video ? (
                      <LoaderCircle className="size-6 animate-spin" />
                    ) : (
                      <VideoOff className="size-6" strokeWidth={1.65} />
                    )}
                  </span>
                  <span className="lobby-camera-label">
                    {media.busy.video ? "等待摄像头权限…" : "摄像头已关闭"}
                  </span>
                  {!media.busy.video && (
                    <span className="lobby-camera-action">点击开启预览</span>
                  )}
                </button>
              </div>
            )}
          </div>
          <figcaption className="mt-3 flex select-none items-center gap-2 text-[13px] leading-5 text-text-muted">
            <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0" />
            预览仅自己可见，加入后才会连接会议。
          </figcaption>
        </figure>
        <section aria-labelledby="lobby-meeting-title" className="min-w-0 pb-7">
          <p className="mb-2 select-none text-sm font-medium text-text-muted">
            准备加入
          </p>
          <h1 id="lobby-meeting-title" className="meeting-lobby-title">
            {title || "会议"}
          </h1>
          <div className="divide-y divide-border-row border-y border-border-row">
            <LobbyDeviceCard kind="audio" media={media} level={level} />
            <LobbyDeviceCard kind="video" media={media} />
          </div>
          {pending && (
            <p
              role="status"
              className="mt-2.5 select-none text-[13px] text-text-muted"
            >
              正在等待设备权限，仍可仅收听加入。
            </p>
          )}
          <div className="lobby-join-actions">
            <Button
              variant="primary"
              className="lobby-join-primary gap-2.5 px-5"
              disabled={pending}
              onClick={onJoin}
            >
              加入会议
              <ArrowRight aria-hidden="true" className="lobby-arrow-right" />
            </Button>
            <Button
              variant="outline"
              className="px-4"
              icon={<Headphones aria-hidden="true" />}
              onClick={onListen}
            >
              仅收听加入
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}
