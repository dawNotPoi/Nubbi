import { Button } from "@/components/ui/button";
import { Popover } from "@/components/ui/popover";
import type { ReactElement } from "react";
import type { DerivedConnectionStatus } from "../../model/connectionStatus";
import { ConnectionSignalIcon } from "./ConnectionSignalIcon";

type ConnectionStatusProps = {
  derived: DerivedConnectionStatus;
  onRetry: () => void;
};

/**
 * 聚合并导出顶栏网络连接状态组件：动态信号与延迟触发器加上两行极简浮卡。
 * @param props 派生后的网络状态模型及手动重连回调。
 * @returns 含极简浮卡的顶栏网络连接触发器。
 */
export default function ConnectionStatus({
  derived,
  onRetry,
}: ConnectionStatusProps): ReactElement {
  return (
    <Popover
      ariaLabel="网络连接状况"
      className="meeting-room__diagnostics"
      trigger={
        <Button
          variant="ghost"
          size="xs"
          pressable
          className="meeting-room__signal"
          data-tone={derived.tone}
          data-offline={derived.isOffline || undefined}
          aria-label={`网络连接状况：${derived.popoverTitle} ${derived.pingText}`}
        >
          <span className="meeting-room__signal-icon" aria-hidden="true">
            <ConnectionSignalIcon kind={derived.icon} />
          </span>
          <span
            className={
              derived.isNumericTrigger
                ? "meeting-room__signal-num"
                : undefined
            }
          >
            {derived.triggerText}
          </span>
        </Button>
      }
    >
      <div className="meeting-room__diagnostics-head">
        <span className="meeting-room__diagnostics-status">
          <span
            className="meeting-room__diagnostics-dot"
            data-tone={derived.tone}
            aria-hidden="true"
          />
          {derived.popoverTitle}
        </span>
        <span className="meeting-room__diagnostics-ping" data-tone={derived.tone}>
          {derived.pingText}
        </span>
      </div>
      <p className="meeting-room__diagnostics-desc">{derived.description}</p>
      {derived.canRetry && (
        <Button
          variant="outline"
          size="xs"
          pressable
          className="meeting-room__diagnostics-retry"
          onClick={onRetry}
        >
          重新连接
        </Button>
      )}
    </Popover>
  );
}
