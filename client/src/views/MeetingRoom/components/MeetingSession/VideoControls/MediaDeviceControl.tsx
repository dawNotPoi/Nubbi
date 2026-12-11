import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronUp } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import type { DeviceStatus } from "../../../types";

type MediaDeviceControlProps = {
  deviceName: "麦克风" | "摄像头";
  label: string;
  icon: ReactNode;
  status: DeviceStatus;
  devices: MediaDeviceInfo[];
  busy: boolean;
  onToggle: () => void;
  onSelect: (id: string) => void;
};

/**
 * 将设备开关与设备选择拆成独立的可聚焦控件，选设备时沿用当前开关状态。
 * @param props 设备名称、显示与授权状态、设备列表及操作。
 * @returns 带有上拉设备选择菜单的分组按钮。
 */
export function MediaDeviceControl({
  deviceName,
  label,
  icon,
  status,
  devices,
  busy,
  onToggle,
  onSelect,
}: MediaDeviceControlProps): ReactElement {
  const available = devices.filter((device) => device.deviceId);
  const menuLabel = `选择${deviceName}设备`;

  return (
    <div
      role="group"
      aria-label={deviceName}
      className="meeting-room__device"
      data-off={!status.open}
    >
      <Button
        variant="ghost"
        pressable
        className="meeting-room__control-action meeting-room__device-toggle"
        aria-label={busy ? `等待${deviceName}权限` : deviceName}
        aria-pressed={status.open}
        title={label}
        loading={busy}
        onClick={onToggle}
      >
        {!busy && icon}
        <span className="meeting-room__control-label">
          {busy ? "等待权限…" : label}
        </span>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={busy}
          render={
            <Button
              variant="ghost"
              size="icon-compact"
              pressable
              className="meeting-room__device-menu-trigger"
              disabled={busy}
              aria-busy={busy}
              aria-label={menuLabel}
              title={menuLabel}
            />
          }
        >
          <ChevronUp size={12} aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="top"
          align="start"
          sideOffset={8}
          aria-label={menuLabel}
          className="meeting-room__device-menu"
        >
          {available.length ? (
            <DropdownMenuRadioGroup
              value={status.deviceId}
              onValueChange={onSelect}
            >
              {available.map((device, index) => (
                <DropdownMenuRadioItem
                  key={device.deviceId}
                  value={device.deviceId}
                >
                  <span
                    className="meeting-room__participant-name"
                    title={device.label}
                  >
                    {device.label || `设备 ${index + 1}`}
                  </span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          ) : (
            <DropdownMenuItem disabled>
              暂无设备，请先开启以授权
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
