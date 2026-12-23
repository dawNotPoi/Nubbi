import { NubbiBrand } from "@/components/brand/NubbiBrand";
import { Button } from "@/components/ui/button";
import { LockKeyhole } from "lucide-react";
import type { ReactElement } from "react";
import type { LobbyViewProps } from "./lobby";
import { LobbyDeviceFeedback } from "./LobbyDeviceFeedback";
import { LobbyDeviceSelectors } from "./LobbyDeviceSelectors";
import { LobbyPreviewStage } from "./LobbyPreviewStage";

/**
 * 手机端在固定操作栏上方独立滚动，确保长标题与设备报错不会挤走入会入口。
 * @param props 会议标题、本人资料、本机设备、权限状态与入会操作。
 * @returns 手机端入会准备界面。
 */
export function MobileMeetingLobby({
  title,
  user,
  media,
  preview,
  pending,
  onJoin,
  onSkipPending,
}: LobbyViewProps): ReactElement {
  return (
    <main className="meeting-lobby meeting-lobby-mobile">
      <div className="lobby-mobile-scroll">
        <section className="lobby-mobile-content" aria-labelledby="lobby-meeting-title">
          <div className="lobby-eyebrow">
            <NubbiBrand size={20} showWordmark={false} />
            <span>准备加入</span>
          </div>
          <h1 id="lobby-meeting-title" className="meeting-lobby-title">
            {title || "会议"}
          </h1>
          <figure className="mt-5 min-w-0">
            <LobbyPreviewStage media={media} preview={preview} user={user} />
            <figcaption className="lobby-privacy">
              <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0" />
              预览仅自己可见，加入后才会连接会议
            </figcaption>
          </figure>
          <LobbyDeviceSelectors media={media} />
          <LobbyDeviceFeedback media={media} pending={pending} onSkipPending={onSkipPending} />
        </section>
      </div>
      <footer className="lobby-mobile-footer">
        <div className="mx-auto max-w-md">
          <Button
            variant="primary"
            className="lobby-join-primary w-full"
            disabled={pending}
            onClick={onJoin}
          >
            加入会议
          </Button>
        </div>
      </footer>
    </main>
  );
}
