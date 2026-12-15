import { Button } from "@/components/ui/button";
import { LoaderCircle } from "lucide-react";
import type { ReactElement } from "react";
import type { DerivedConnectionStatus } from "../model/connectionStatus";

type ConnectionFloatingCapsuleProps = {
  capsule: DerivedConnectionStatus["capsule"];
  onRetry: () => void;
};

/**
 * 仅在本机掉线重连或连接异常时浮现于舞台顶部中央，不推挤视频画框高度。
 * @param props 胶囊文案、图标形态与手动重连操作。
 * @returns 白底细边圆角悬浮胶囊，连接正常时返回空节点。
 */
export function ConnectionFloatingCapsule({
  capsule,
  onRetry,
}: ConnectionFloatingCapsuleProps): ReactElement | null {
  if (!capsule) return null;

  return (
    <div
      className="meeting-room__connection-capsule"
      role="status"
      aria-live="polite"
    >
      <span className="meeting-room__connection-capsule-icon" aria-hidden="true">
        {capsule.icon === "reconnecting" ? (
          <LoaderCircle
            size={13.5}
            className="animate-spin motion-reduce:animate-none"
          />
        ) : (
          <span className="meeting-room__diagnostics-dot" data-tone="danger" />
        )}
      </span>
      <span className="meeting-room__connection-capsule-text">
        {capsule.text}
      </span>
      {capsule.canRetry && (
        <Button
          variant="outline"
          size="xs"
          pressable
          className="meeting-room__connection-capsule-retry"
          onClick={onRetry}
        >
          重新连接
        </Button>
      )}
    </div>
  );
}
