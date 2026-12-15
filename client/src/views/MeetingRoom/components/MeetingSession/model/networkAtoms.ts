import { atom } from "jotai";
import { atomFamily } from "jotai-family";
import { HIGH_LATENCY_MS } from "./connectionStatus";

/** RTT 微抖动死区（毫秒）：在此范围内且未跨越告警阈值时不触发原子更新。 */
export const RTT_DEADBAND_MS = 2;

/** 本机汇总网络指标快照。 */
export type NetworkSummarySnapshot = {
  rttMs: number | null;
  route?: "direct" | "relay";
};

/** WebRTC 已连通远端链路的汇总指标（下中位数 RTT + 聚合传输模式），仅由 PeerNetwork 更新。 */
export const peerSummaryNetworkAtom = atom<NetworkSummarySnapshot>({
  rttMs: null,
  route: undefined,
});

/** 是否已存在有效 WebRTC 媒体 RTT；供单人回退测速 Hook 订阅以决定是否停发 meeting:ping。 */
export const hasWebRtcRttAtom = atom(
  (get) => get(peerSummaryNetworkAtom).rttMs !== null,
);

/** 单人或 WebRTC 尚未产出 RTT 时的 Socket 回退往返延迟（毫秒）。 */
export const socketFallbackRttAtom = atom<number | null>(null);

/** 顶栏网络状态与本机成员徽章共用的最终有效汇总指标（WebRTC 优先，Socket 回退）。 */
export const effectiveSummaryNetworkAtom = atom<NetworkSummarySnapshot>(
  (get) => {
    const peerSummary = get(peerSummaryNetworkAtom);
    if (peerSummary.rttMs !== null) return peerSummary;
    return {
      rttMs: get(socketFallbackRttAtom),
      route: undefined,
    };
  },
);

/** 按远端成员 peerId 独立拆分的实时 RTT 原子族（毫秒），实现单成员叶子级 O(1) 原地更新。 */
export const peerRttAtomFamily = atomFamily((peerId: string) => {
  void peerId;
  return atom<number | null>(null);
});

/**
 * 应用微抖动死区过滤：波动不超过 ±2ms 且未跨越 150ms 黄灯阈值时保持旧值，避免无意义重渲染。
 * @param previous 上一次已发布的毫秒数。
 * @param next 本次新采样的毫秒数。
 * @returns 过滤后的稳定毫秒数。
 */
export function stabilizeRttMs(
  previous: number | null,
  next: number | null,
): number | null {
  if (previous === null || next === null) return next;
  const crossedWarning =
    (previous >= HIGH_LATENCY_MS) !== (next >= HIGH_LATENCY_MS);
  if (crossedWarning) return next;
  if (Math.abs(next - previous) <= RTT_DEADBAND_MS) return previous;
  return next;
}

/**
 * 计算多人 WebRTC 链路的下中位数 RTT，排除个别远端弱网污染且不被局域网单点掩盖外网拥塞。
 * @param rtts 所有已连通远端链路的有效 RTT 列表。
 * @returns 下中位数毫秒值，无有效样本时返回 null。
 */
export function computeLowerMedianRtt(rtts: number[]): number | null {
  if (rtts.length === 0) return null;
  const sorted = [...rtts].sort((left, right) => left - right);
  return sorted[Math.floor((sorted.length - 1) / 2)] ?? null;
}
