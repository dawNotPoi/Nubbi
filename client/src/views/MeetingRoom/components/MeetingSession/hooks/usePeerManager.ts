import { useStore } from "jotai";
import {
  useMemo,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { Socket } from "socket.io-client";
import {
  computeLowerMedianRtt,
  peerRttAtomFamily,
  peerSummaryNetworkAtom,
  stabilizeRttMs,
} from "../model/networkAtoms";
import { PeerNetwork } from "../rtc/peerNetwork";
import type { PeerManager, RemoteStreamMap } from "../rtc/types";

/**
 * 封装并稳定化媒体连接管理器实例，通过 Jotai useStore 点对点写入单人及汇总 RTT 原子，避免根组件重渲染。
 * @param input 信令访问器及远端流发布器。
 * @returns 稳定身份的媒体连接协调器。
 */
export function usePeerManager(input: {
  getSocket: () => Socket | null;
  setRemoteStreams: Dispatch<SetStateAction<RemoteStreamMap>>;
}): PeerManager {
  const { getSocket, setRemoteStreams } = input;
  const store = useStore();

  const network = useMemo(
    () =>
      new PeerNetwork({
        socket: getSocket,
        onStreams: setRemoteStreams,
        telemetry: {
          setPeerRtt: (peerId, nextRttMs) => {
            const peerAtom = peerRttAtomFamily(peerId);
            const current = store.get(peerAtom);
            const stabilized = stabilizeRttMs(current, nextRttMs);
            if (stabilized !== current) {
              store.set(peerAtom, stabilized);
            }
          },
          removePeer: (peerId) => {
            peerRttAtomFamily.remove(peerId);
          },
          setSummary: (next) => {
            const current = store.get(peerSummaryNetworkAtom);
            const stabilizedRtt = stabilizeRttMs(current.rttMs, next.rttMs);
            if (
              current.rttMs !== stabilizedRtt ||
              current.route !== next.route
            ) {
              store.set(peerSummaryNetworkAtom, {
                rttMs: stabilizedRtt,
                route: next.route,
              });
            }
          },
          computeSummaryRtt: computeLowerMedianRtt,
          resetAll: (peerIds) => {
            for (const peerId of peerIds) {
              peerRttAtomFamily.remove(peerId);
            }
            const current = store.get(peerSummaryNetworkAtom);
            if (current.rttMs !== null || current.route !== undefined) {
              store.set(peerSummaryNetworkAtom, {
                rttMs: null,
                route: undefined,
              });
            }
          },
        },
      }),
    [getSocket, setRemoteStreams, store],
  );

  return useMemo<PeerManager>(
    () => ({
      configure: (servers) => network.configure(servers),
      reconcile: (peerIds) => network.reconcile(peerIds),
      acceptSession: (session, servers) =>
        network.acceptSession(session, servers),
      suspend: () => network.suspend(),
      acceptSignal: (signal) => network.acceptSignal(signal),
      updateLocalStream: (stream) => network.update(stream),
      removePeer: (peerId) => network.remove(peerId),
      destroyAllPeers: () => network.reset(),
    }),
    [network],
  );
}
