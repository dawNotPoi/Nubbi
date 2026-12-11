import { useEffect, useMemo, useState } from "react";
import type { PeerStatusMap } from "../rtc/connectionTypes";
import type { MeetingConnectionStatus } from "./useMeetingSession";

const SOCKET_PING_INTERVAL_MS = 5_000;

type UseMeetingPingOptions = {
  status: MeetingConnectionStatus;
  peerStatuses: PeerStatusMap;
  pingRoom: () => Promise<number | null>;
};

/** 极简连接组件所需的实时延迟与传输链路信息。 */
export type MeetingPingResult = {
  pingMs: number | null;
  route?: "direct" | "relay";
};

/**
 * 优先从已连通的 WebRTC 链路读取实时 RTT；无远端媒体连接时周期性通过 Socket 心跳测速。
 * @param options 当前入会阶段、成员连接状态表及 Socket 心跳测速操作。
 * @returns 实时往返延迟（毫秒）与汇总传输模式。
 */
export function useMeetingPing({
  status,
  peerStatuses,
  pingRoom,
}: UseMeetingPingOptions): MeetingPingResult {
  const [socketRttMs, setSocketRttMs] = useState<number | null>(null);

  const { peerRttMs, route } = useMemo<{
    peerRttMs: number | null;
    route?: "direct" | "relay";
  }>(() => {
    const connectedPeers = Object.values(peerStatuses).filter(
      (peer) => peer.state === "connected",
    );
    const rtts = connectedPeers
      .map((peer) => peer.rttMs)
      .filter(
        (value): value is number =>
          typeof value === "number" && Number.isFinite(value),
      );
    const averageRtt =
      rtts.length > 0
        ? Math.round(rtts.reduce((total, value) => total + value, 0) / rtts.length)
        : null;
    const aggregatedRoute = connectedPeers.some(
      (peer) => peer.route === "relay",
    )
      ? "relay"
      : connectedPeers.some((peer) => peer.route === "direct")
        ? "direct"
        : undefined;
    return { peerRttMs: averageRtt, route: aggregatedRoute };
  }, [peerStatuses]);

  useEffect(() => {
    if (status !== "joined") return;
    let cancelled = false;
    const measure = (): void => {
      void pingRoom().then((ms) => {
        if (!cancelled && ms !== null) setSocketRttMs(ms);
      });
    };
    measure();
    const timer = window.setInterval(measure, SOCKET_PING_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pingRoom, status]);

  if (status !== "joined") {
    return { pingMs: null, route: undefined };
  }

  return {
    pingMs: peerRttMs ?? socketRttMs,
    route,
  };
}
