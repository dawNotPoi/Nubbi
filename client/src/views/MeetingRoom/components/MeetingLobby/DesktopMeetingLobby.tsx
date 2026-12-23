import { NubbiBrand } from "@/components/brand/NubbiBrand";
import { Button } from "@/components/ui/button";
import { ArrowRight, LockKeyhole } from "lucide-react";
import type { ReactElement } from "react";
import type { LobbyViewProps } from "./lobby";
import { LobbyDeviceFeedback } from "./LobbyDeviceFeedback";
import { LobbyDeviceSelectors } from "./LobbyDeviceSelectors";
import { LobbyPreviewStage } from "./LobbyPreviewStage";

/**
 * 让会议标题、本机预览和入会操作共用一条中轴。
 * @param props 会议标题、本人资料、本机设备、权限状态与入会操作。
 * @returns 桌面端单列会议准备页。
 */
export function DesktopMeetingLobby({
  title,
  user,
  media,
  preview,
  pending,
  onJoin,
  onSkipPending,
}: LobbyViewProps): ReactElement {
  return (
    <div className="meeting-lobby meeting-lobby-desktop">
      <main className="meeting-lobby-stage" aria-labelledby="lobby-meeting-title">
        <header>
          <div className="lobby-eyebrow">
            <NubbiBrand size={20} showWordmark={false} />
            <span>准备加入</span>
          </div>
          <h1 id="lobby-meeting-title" className="meeting-lobby-title">
            {title || "会议"}
          </h1>
        </header>
        <LobbyPreviewStage media={media} preview={preview} user={user} />
        <LobbyDeviceSelectors media={media} />
        <LobbyDeviceFeedback media={media} pending={pending} onSkipPending={onSkipPending} />
        <div className="mt-[22px] flex justify-center">
          <Button
            variant="primary"
            className="lobby-join-primary min-w-[208px] min-h-[42px] px-7 text-[14.5px] gap-2"
            disabled={pending}
            onClick={onJoin}
          >
            加入会议
            <ArrowRight aria-hidden="true" className="lobby-arrow-right" />
          </Button>
        </div>
        <p className="lobby-privacy">
          <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0" />
          预览仅自己可见，加入后才会连接会议
        </p>
      </main>
    </div>
  );
}
