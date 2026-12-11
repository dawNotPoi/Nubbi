import { Alert } from "@/components/ui/alert";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { LoaderCircle, Mic, MicOff, Video, VideoOff } from "lucide-react";
import { useId, type ReactElement } from "react";
import type { LocalMedia } from "../../hooks/useLocalMedia";
import type { MediaToggleKind } from "../../types";

const DEVICE_CONTROLS = {
  audio: { name: "麦克风", on: Mic, off: MicOff },
  video: { name: "摄像头", on: Video, off: VideoOff },
};

type LobbyDeviceCardProps = {
  kind: MediaToggleKind;
  media: LocalMedia;
  level?: number;
};

/**
 * 显示单路设备的开关、输入电平、实际可选来源及权限反馈。
 * @param props 设备类型、本地媒体状态与可选音频电平。
 * @returns 单路设备控制卡片。
 */
export function LobbyDeviceCard({
  kind,
  media,
  level,
}: LobbyDeviceCardProps): ReactElement {
  const id = useId();
  const { name, on, off } = DEVICE_CONTROLS[kind];
  const { open, deviceId } = media[kind];
  const busy = media.busy[kind];
  const Icon = open ? on : off;
  const options = media.devices[kind]
    .filter((device) => device.deviceId)
    .map((device, index) => ({
      value: device.deviceId,
      label: device.label || `${name} ${index + 1}`,
    }));

  return (
    <div
      className="lobby-device-card"
      data-open={open || undefined}
      data-busy={busy || undefined}
    >
      <div className="lobby-device-row">
        <label className="lobby-device-toggle" htmlFor={id}>
          <span className="lobby-device-icon" aria-hidden="true">
            {busy ? (
              <LoaderCircle className="size-[18px] animate-spin" />
            ) : (
              <Icon className="size-[18px]" strokeWidth={1.8} />
            )}
          </span>
          <span className="lobby-device-heading">
            <span className="text-[15px] font-semibold text-text-primary">
              {name}
            </span>
            {level !== undefined && (
              <span
                className="lobby-input-meter"
                role="meter"
                aria-label="麦克风输入电平"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={level}
                data-live={open || undefined}
              >
                {Array.from({ length: 7 }, (_, index) => (
                  <span
                    key={index}
                    data-active={open && index < Math.ceil((level * 7) / 100)}
                  />
                ))}
              </span>
            )}
          </span>
          <span
            aria-hidden="true"
            className="lobby-device-status"
            data-open={open || undefined}
          >
            {open && !busy ? <span className="lobby-device-dot" /> : null}
            {busy ? "等待授权" : open ? "已开" : "已关"}
          </span>
        </label>
        <Switch
          id={id}
          aria-label={name}
          checked={open}
          disabled={busy}
          aria-busy={busy}
          className="lobby-device-switch"
          onCheckedChange={(checked) => void media.toggle(kind, checked)}
        />
      </div>
      <div className="lobby-device-source">
        {options.length ? (
          <Select
            className="lobby-device-select"
            aria-label={`选择${name}设备`}
            options={options}
            value={deviceId || undefined}
            disabled={busy}
            placeholder="选择设备"
            onValueChange={(nextId) => void media.select(kind, nextId)}
          />
        ) : (
          <span className="lobby-device-hint">
            {busy ? "正在等待浏览器授权…" : "开启后可选择设备"}
          </span>
        )}
      </div>
      {media.errors[kind] && (
        <Alert className="mt-2.5" tone="warning" title={media.errors[kind]} />
      )}
    </div>
  );
}
