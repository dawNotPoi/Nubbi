import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetRow,
  SheetSeparator,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Check, Ellipsis, Monitor, MonitorOff } from "lucide-react";
import { useState, type ReactElement } from "react";
import type { VideoControlsProps } from "./types";

type MobileMeetingToolsProps = Pick<
  VideoControlsProps,
  | "devices"
  | "audioStatus"
  | "videoStatus"
  | "busy"
  | "isScreenSharing"
  | "onSwitchDevice"
  | "onToggleScreenShare"
> & { shareLabel: string };

/**
 * 小屏将选择输入源与共享放到同一面板，切换设备只调用原有选择动作。
 * @param props 可用设备、当前选项、授权状态与共享操作。
 * @returns 底栏更多入口和带设备选择的面板。
 */
export default function MobileMeetingTools({
  devices,
  audioStatus,
  videoStatus,
  busy,
  isScreenSharing,
  shareLabel,
  onSwitchDevice,
  onToggleScreenShare,
}: MobileMeetingToolsProps): ReactElement {
  const [open, setOpen] = useState(false);
  const groups = [
    { kind: "audio", input: "audioinput", name: "麦克风", status: audioStatus },
    { kind: "video", input: "videoinput", name: "摄像头", status: videoStatus },
  ] as const;

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            className="meeting-room__control-action"
            data-appearance={isScreenSharing ? "sharing" : undefined}
            aria-label={isScreenSharing ? "正在共享屏幕，更多操作" : "更多操作，屏幕共享与设备选择"}
          />
        }
      >
        {isScreenSharing ? <Monitor aria-hidden="true" /> : <Ellipsis aria-hidden="true" />}
        <span className="meeting-room__control-label">{isScreenSharing ? "共享中" : "更多"}</span>
      </SheetTrigger>
      <SheetContent className="meeting-sheet" header={<SheetTitle>更多操作</SheetTitle>} showClose>
        <SheetRow
          disabled={busy.screen}
          aria-busy={busy.screen}
          onClick={() => {
            setOpen(false);
            onToggleScreenShare();
          }}
        >
          {isScreenSharing ? <MonitorOff aria-hidden="true" /> : <Monitor aria-hidden="true" />}
          {shareLabel}
        </SheetRow>
        {groups.map(({ kind, input, name, status }) => {
          const available = devices[kind].filter((device) => device.deviceId);
          return (
            <section key={kind} aria-label={`选择${name}设备`}>
              <SheetSeparator />
              <h3 className="px-2.5 py-1 text-[13px] font-medium text-text-muted">{name}</h3>
              {available.length ? (
                available.map(({ deviceId, label }, index) => (
                  <SheetRow
                    key={deviceId}
                    disabled={busy[kind]}
                    aria-pressed={status.deviceId === deviceId}
                    className="justify-between py-2 wrap-anywhere aria-pressed:bg-bg-selected"
                    onClick={() => {
                      setOpen(false);
                      if (deviceId !== status.deviceId) onSwitchDevice(input, deviceId);
                    }}
                  >
                    {label || `${name} ${index + 1}`}
                    {status.deviceId === deviceId && <Check aria-hidden="true" />}
                  </SheetRow>
                ))
              ) : (
                <p className="px-2.5 py-2 text-sm text-text-muted">
                  {busy[kind] ? "正在等待授权…" : `开启${name}后可选择设备`}
                </p>
              )}
            </section>
          );
        })}
      </SheetContent>
    </Sheet>
  );
}
