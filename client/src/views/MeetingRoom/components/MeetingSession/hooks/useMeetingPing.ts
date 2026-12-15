import { useAtomValue, useSetAtom } from "jotai";
import { useEffect } from "react";
import {
  hasWebRtcRttAtom,
  socketFallbackRttAtom,
  stabilizeRttMs,
} from "../model/networkAtoms";
import type { MeetingConnectionStatus } from "./useMeetingSession";

const SOCKET_FALLBACK_PING_INTERVAL_MS = 10_000;

type UseMeetingPingOptions = {
  status: MeetingConnectionStatus;
  pingRoom: () => Promise<number | null>;
};

/**
 * 仅在无有效 WebRTC 媒体 RTT 时（单人独处或握手未完成）按 10s 低频运行 Socket 回退测速；
 * 后台标签页自动暂停，有远端媒体 RTT 时彻底停发 meeting:ping，结果直写 Jotai 原子不触发上层重渲染。
 * @param options 当前入会连接阶段与 Socket 只读测速函数。
 * @returns 无返回值。
 */
export function useMeetingPing({
  status,
  pingRoom,
}: UseMeetingPingOptions): void {
  const hasWebRtcRtt = useAtomValue(hasWebRtcRttAtom);
  const setSocketFallbackRtt = useSetAtom(socketFallbackRttAtom);

  useEffect(() => {
    if (status !== "joined" || hasWebRtcRtt) {
      setSocketFallbackRtt(null);
      return;
    }

    let cancelled = false;
    let timer: number | undefined;

    const isVisible = (): boolean =>
      typeof document === "undefined" || document.visibilityState === "visible";

    const measure = (): void => {
      if (cancelled || !isVisible()) return;
      void pingRoom().then((ms) => {
        if (cancelled || ms === null) return;
        setSocketFallbackRtt((previous) => stabilizeRttMs(previous, ms));
      });
    };

    const startTimer = (): void => {
      if (timer !== undefined || !isVisible()) return;
      timer = window.setInterval(measure, SOCKET_FALLBACK_PING_INTERVAL_MS);
    };

    const stopTimer = (): void => {
      if (timer === undefined) return;
      window.clearInterval(timer);
      timer = undefined;
    };

    const handleVisibilityChange = (): void => {
      if (isVisible()) {
        measure();
        startTimer();
      } else {
        stopTimer();
      }
    };

    if (isVisible()) {
      measure();
      startTimer();
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      cancelled = true;
      stopTimer();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      setSocketFallbackRtt(null);
    };
  }, [hasWebRtcRtt, pingRoom, setSocketFallbackRtt, status]);
}
