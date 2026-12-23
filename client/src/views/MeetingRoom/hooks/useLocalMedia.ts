import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { DeviceCapture } from "../media/deviceCapture";
import { MediaState, type MediaSnapshot } from "../media/mediaState";
import { ScreenCapture } from "../media/screenCapture";
import type { MediaDevices, MediaToggleKind } from "../types";

/** 本地媒体 Hook 的公共接口。 */
export type LocalMedia = MediaSnapshot & {
  devices: MediaDevices;
  stream: MediaStream;
  toggle: (kind: MediaToggleKind, enabled: boolean) => Promise<void>;
  select: (kind: MediaToggleKind, deviceId: string) => Promise<void>;
  startScreenShare: () => Promise<void>;
  stopScreenShare: () => void;
  clearError: (kind: MediaToggleKind | "screen") => void;
  clearAllErrors: () => void;
  release: () => void;
};

/**
 * 供准备页和会议室共享的本地媒体控制器；卸载时失效异步请求并释放设备。
 * @returns 媒体流、设备列表、开关切换、错误清理与释放接口。
 */
export function useLocalMedia(): LocalMedia {
  const state = useMemo(() => new MediaState(), []);
  const capture = useMemo(() => new DeviceCapture(state), [state]);
  const screen = useMemo(() => new ScreenCapture(state), [state]);
  const snapshot = useSyncExternalStore(state.subscribe, state.read);
  const [devices, setDevices] = useState<MediaDevices>({
    audio: [],
    video: [],
  });

  useEffect(() => {
    state.activate();
    window.addEventListener("pagehide", state.release);
    return () => {
      window.removeEventListener("pagehide", state.release);
      state.release();
    };
  }, [state]);

  useEffect(() => {
    let cancelled = false;
    /**
     * 重新枚举可用设备，视图卸载后不再写回状态。
     * @returns 本轮枚举完成后结束。
     */
    const refresh = async (): Promise<void> => {
      try {
        const list = await navigator.mediaDevices?.enumerateDevices();
        if (!cancelled && list) {
          setDevices({
            audio: list.filter((device) => device.kind === "audioinput"),
            video: list.filter((device) => device.kind === "videoinput"),
          });
        }
      } catch {
        /* 枚举失败不妨碍用户主动请求权限。 */
      }
    };
    void refresh();
    navigator.mediaDevices?.addEventListener("devicechange", refresh);
    return () => {
      cancelled = true;
      navigator.mediaDevices?.removeEventListener("devicechange", refresh);
    };
  }, [snapshot.audio.deviceId, snapshot.video.deviceId]);

  return {
    ...snapshot,
    devices,
    stream: state.stream,
    toggle: capture.toggle,
    select: capture.select,
    startScreenShare: screen.start,
    stopScreenShare: screen.stop,
    clearError: state.clearError,
    clearAllErrors: state.clearAllErrors,
    release: state.release,
  };
}
