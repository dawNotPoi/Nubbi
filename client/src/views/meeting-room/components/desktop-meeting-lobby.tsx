import { NubbiBrand } from "@/components/brand/NubbiBrand";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, ArrowRight, Headphones, LoaderCircle, LockKeyhole, Mic, MicOff, Video, VideoOff } from "lucide-react";
import { useId, type ReactElement } from "react";
import type { LocalMedia } from "../hooks/use-local-media";
import type { MediaToggleKind } from "../types";
import "./desktop-meeting-lobby.css";

interface DesktopMeetingLobbyProps {
  title: string;
  media: LocalMedia;
  preview: ReactElement;
  level: number;
  onCancel: () => void;
  onJoin: () => void;
  onListen: () => void;
}

const DEVICE_CONTROLS = {
  audio: { name: "麦克风", on: Mic, off: MicOff },
  video: { name: "摄像头", on: Video, off: VideoOff },
};

/**
 * 显示单路设备的开关、实际可选来源及权限反馈；整行开关头部可点击且具备清晰指针状态。
 * @param props 设备类型、本地媒体状态与可选音频电平。
 * @returns 单路设备控制项。
 */
function LobbyDevice({ kind, media, level }: { kind: MediaToggleKind; media: LocalMedia; level?: number }): ReactElement {
  const id = useId();
  const { name, on, off } = DEVICE_CONTROLS[kind];
  const { open, deviceId } = media[kind];
  const busy = media.busy[kind];
  const Icon = open ? on : off;
  const options = media.devices[kind].filter(device => device.deviceId).map((device, index) => ({
    value: device.deviceId, label: device.label || `${name} ${index + 1}`,
  }));

  return (
    <div className="lobby-device-card" data-open={open || undefined} data-busy={busy || undefined}>
      <div className="lobby-device-row">
        <label className="lobby-device-toggle" htmlFor={id}>
          <span className="lobby-device-icon" aria-hidden="true">
            {busy ? <LoaderCircle className="size-[18px] animate-spin" /> : <Icon className="size-[18px]" strokeWidth={1.8} />}
          </span>
          <span className="lobby-device-heading">
            <span className="text-[15px] font-semibold text-text-primary">{name}</span>
            {level !== undefined && (
              <span className="lobby-input-meter" role="meter" aria-label="麦克风输入电平"
                aria-valuemin={0} aria-valuemax={100} aria-valuenow={level} data-live={open || undefined}>
                {Array.from({ length: 7 }, (_, index) => (
                  <span key={index} data-active={open && index < Math.ceil(level * 7 / 100)} />
                ))}
              </span>
            )}
          </span>
          <span aria-hidden="true" className="lobby-device-status" data-open={open || undefined}>
            {open && !busy ? <span className="lobby-device-dot" /> : null}
            {busy ? "等待授权" : open ? "已开" : "已关"}
          </span>
        </label>
        <Switch id={id} aria-label={name} checked={open} disabled={busy} aria-busy={busy}
          className="lobby-device-switch"
          onCheckedChange={checked => void media.toggle(kind, checked)} />
      </div>
      <div className="lobby-device-source">
        {options.length ? (
          <Select className="lobby-device-select" aria-label={`选择${name}设备`}
            options={options} value={deviceId || undefined} disabled={busy} placeholder="选择设备"
            onValueChange={nextId => void media.select(kind, nextId)} />
        ) : (
          <span className="lobby-device-hint">{busy ? "正在等待浏览器授权…" : "开启后可选择设备"}</span>
        )}
      </div>
      {media.errors[kind] && <Alert className="mt-2.5" tone="warning" title={media.errors[kind]} />}
    </div>
  );
}

/**
 * 将本机预览与入会操作并排展示，设备状态由会议入口统一持有。
 * @param props 会议名称、本机画面和电平，以及返回和入会操作。
 * @returns 桌面会议准备页。
 */
export function DesktopMeetingLobby({ title, media, preview, level, onCancel, onJoin, onListen }: DesktopMeetingLobbyProps): ReactElement {
  const pending = media.busy.audio || media.busy.video;
  return (
    <div className="meeting-lobby-desktop">
      <header className="meeting-lobby-bar">
        <NubbiBrand size="sm" />
        <Button variant="ghost" className="lobby-back-button" onClick={onCancel} icon={<ArrowLeft aria-hidden="true" className="lobby-arrow-left" />}>
          返回会议列表
        </Button>
      </header>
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
                  aria-label={media.busy.video ? "正在等待摄像头权限" : "开启摄像头预览"}
                  onClick={() => void media.toggle("video", true)}
                >
                  <span className="lobby-camera-symbol" aria-hidden="true">
                    {media.busy.video
                      ? <LoaderCircle className="size-6 animate-spin" />
                      : <VideoOff className="size-6" strokeWidth={1.65} />}
                  </span>
                  <span className="lobby-camera-label">
                    {media.busy.video ? "等待摄像头权限…" : "摄像头已关闭"}
                  </span>
                  {!media.busy.video && <span className="lobby-camera-action">点击开启预览</span>}
                </button>
              </div>
            )}
          </div>
          <figcaption className="mt-3 flex select-none items-center gap-2 text-[13px] leading-5 text-text-muted">
            <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0" />预览仅自己可见，加入后才会连接会议。
          </figcaption>
        </figure>
        <section aria-labelledby="lobby-meeting-title" className="min-w-0 pb-7">
          <p className="mb-2 select-none text-sm font-medium text-text-muted">准备加入</p>
          <h1 id="lobby-meeting-title" className="meeting-lobby-title">
            {title || "会议"}
          </h1>
          <div className="divide-y divide-border-row border-y border-border-row">
            <LobbyDevice kind="audio" media={media} level={level} />
            <LobbyDevice kind="video" media={media} />
          </div>
          {pending && <p role="status" className="mt-2.5 select-none text-[13px] text-text-muted">正在等待设备权限，仍可仅收听加入。</p>}
          <div className="lobby-join-actions">
            <Button variant="primary" className="lobby-join-primary gap-2.5 px-5" disabled={pending} onClick={onJoin}>
              加入会议<ArrowRight aria-hidden="true" className="lobby-arrow-right" />
            </Button>
            <Button variant="outline" className="px-4" icon={<Headphones aria-hidden="true" />} onClick={onListen}>
              仅收听加入
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}
