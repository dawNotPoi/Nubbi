import { useAtomValue, useSetAtom } from "jotai";
import { useEffect } from "react";
import { hasWebRtcRttAtom, socketFallbackRttAtom, stabilizeRttMs } from "../model/networkAtoms";
import type { MeetingConnectionStatus } from "../model/connectionStatus";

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
export function useMeetingPing({ status, pingRoom }: UseMeetingPingOptions): void {
  const hasWebRtcRtt = useAtomValue(hasWebRtcRttAtom);
  const setSocketFallbackRtt = useSetAtom(socketFallbackRttAtom);

  useEffect(() => {
    if (status !== "joined" || hasWebRtcRtt) {
      setSocketFallbackRtt(null);
      return;
    }

    let cancelled = false;
    let timer: number | undefined;

    /** 仅在页面可见时测量备用连接延迟。 */
    const isVisible = (): boolean =>
      typeof document === "undefined" || document.visibilityState === "visible";

    /**
     * 跳过隐藏页面和已结束的会话，避免旧结果覆盖当前连接。
     * @returns 无返回值。
     */
    const measure = (): void => {
      if (cancelled || !isVisible()) return;
      void pingRoom().then((ms) => {
        if (cancelled || ms === null) return;
        setSocketFallbackRtt((previous) => stabilizeRttMs(previous, ms));
      });
    };

    /**
     * 只为可见页面创建一个定时测量任务。
     * @returns 无返回值。
     */
    const startTimer = (): void => {
      if (timer !== undefined || !isVisible()) return;
      timer = window.setInterval(measure, SOCKET_FALLBACK_PING_INTERVAL_MS);
    };

    /**
     * 停止当前测量并清空计时器标识。
     * @returns 无返回值。
     */
    const stopTimer = (): void => {
      if (timer === undefined) return;
      window.clearInterval(timer);
      timer = undefined;
    };

    /**
     * 根据页面可见性暂停或恢复延迟测量。
     * @returns 无返回值。
     */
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
