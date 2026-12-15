import { Button } from "@/components/ui/button";
import { Popover } from "@/components/ui/popover";
import { useAtomValue } from "jotai";
import type { ReactElement } from "react";
import { useMeetingPing } from "../../hooks/useMeetingPing";
import {
  deriveConnectionStatus,
  type ConnectionPhaseControl,
} from "../../model/connectionStatus";
import { effectiveSummaryNetworkAtom } from "../../model/networkAtoms";
import { ConnectionSignalIcon } from "./ConnectionSignalIcon";

/**
 * 聚合并导出顶栏网络连接状态叶子组件：内部独立订阅 Jotai 汇总 RTT 原子并托管单人回退测速，
 * 确保延迟毫秒数刷新只重绘此单个按钮，不波及上层顶栏、视频舞台与协作面板。
 * @param props 低频信令连接阶段、错误文案、单人回退测速动作及手动重连回调。
 * @returns 含极简浮卡的顶栏网络连接触发器。
 */
export default function ConnectionStatus({
  status,
  error,
  pingRoom,
  onRetry,
}: ConnectionPhaseControl): ReactElement {
  useMeetingPing({ status, pingRoom });
  const summary = useAtomValue(effectiveSummaryNetworkAtom);
  const derived = deriveConnectionStatus({
    status,
    pingMs: summary.rttMs,
    route: summary.route,
    error,
  });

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
