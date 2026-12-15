import { useAtomValue } from "jotai";
import type { ReactElement } from "react";
import { HIGH_LATENCY_MS } from "./model/connectionStatus";
import {
  effectiveSummaryNetworkAtom,
  peerRttAtomFamily,
} from "./model/networkAtoms";

type ParticipantRttBadgeProps = {
  participantId: string;
  isLocal?: boolean;
};

/**
 * 渲染已采样的毫秒数徽章；无有效样本时不输出占位节点，保持名牌与列表清爽。
 * @param rttMs 当前成员的往返延迟（毫秒）。
 * @returns 等宽数字徽章或 null。
 */
function renderRttValue(rttMs: number | null): ReactElement | null {
  if (rttMs === null) return null;
  return (
    <span
      className="meeting-room__rtt-badge"
      data-warning={rttMs >= HIGH_LATENCY_MS || undefined}
      title={`网络延迟 ${rttMs} ms`}
      aria-label={`网络延迟 ${rttMs} 毫秒`}
    >
      {rttMs}ms
    </span>
  );
}

/** 仅订阅本机汇总 RTT 原子，不创建冗余成员 family 节点。 */
function LocalParticipantRttBadge(): ReactElement | null {
  const { rttMs } = useAtomValue(effectiveSummaryNetworkAtom);
  return renderRttValue(rttMs);
}

/** 仅点对点订阅指定远端成员的独立 RTT 原子，他人延迟变化零触发。 */
function RemoteParticipantRttBadge({
  peerId,
}: {
  peerId: string;
}): ReactElement | null {
  const rttMs = useAtomValue(peerRttAtomFamily(peerId));
  return renderRttValue(rttMs);
}

/**
 * 舞台名牌与右侧成员列表共用的参会者实时 RTT 独立叶子组件（Jotai 原子级局部订阅）。
 * @param props 成员标识（远端为 peerId）与是否为本机成员。
 * @returns 独立原地更新的 RTT 微标。
 */
export function ParticipantRttBadge({
  participantId,
  isLocal = false,
}: ParticipantRttBadgeProps): ReactElement | null {
  if (isLocal) return <LocalParticipantRttBadge />;
  return <RemoteParticipantRttBadge peerId={participantId} />;
}
