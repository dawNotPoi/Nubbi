import { Select } from "@/components/ui/select";
import type { ReactElement } from "react";
import type { LocalMedia } from "../../hooks/useLocalMedia";
import { LOBBY_DEVICES } from "./lobby";

/**
 * 浏览器可能在授权前仅返回空标识的占位设备，只有可切换的来源才展示选择器。
 * @param props 本机输入设备列表、选择状态与切换操作。
 * @returns 可用设备选择区，没有有效设备时不占用布局空间。
 */
export function LobbyDeviceSelectors({ media }: { media: LocalMedia }): ReactElement | null {
  const selectors = LOBBY_DEVICES.map(({ kind, name, Icon }) => {
    const options = media.devices[kind]
      .filter((device) => device.deviceId.trim())
      .map((device, index) => ({
        value: device.deviceId,
        label: device.label.trim() || `${name} ${index + 1}`,
      }));
    if (!options.length) return null;

    return (
      <div key={kind} className="relative flex min-w-0 items-center">
        <Icon
          aria-hidden="true"
          className="pointer-events-none absolute left-3 z-1 size-4 text-text-subtle"
        />
        <Select
          className="lobby-device-select"
          aria-label={`选择${name}设备`}
          placeholder={`默认${name}`}
          options={options}
          value={options.find((option) => option.value === media[kind].deviceId)?.value}
          disabled={media.busy[kind]}
          onValueChange={(deviceId) => void media.select(kind, deviceId)}
        />
      </div>
    );
  }).filter(Boolean);

  return selectors.length ? <div className="lobby-device-selectors">{selectors}</div> : null;
}
