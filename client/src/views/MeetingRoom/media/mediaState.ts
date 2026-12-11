import type { DeviceStatus, MediaToggleKind } from "../types";

/** 本地设备状态；摄像头与共享画面的开关分开保存。 */
export type MediaSnapshot = {
  revision: number;
  audio: DeviceStatus;
  video: DeviceStatus;
  sharing: boolean;
  busy: Record<MediaToggleKind | "screen", boolean>;
  errors: Record<MediaToggleKind | "screen", string>;
};

/** 媒体所有权容器，不建立网络连接，也不主动获取权限。 */
export class MediaState {
  readonly stream = new MediaStream();
  camera: MediaStreamTrack | null = null;
  screen: MediaStreamTrack | null = null;
  active = false;
  generation = 0;
  private listeners = new Set<() => void>();
  private snapshot: MediaSnapshot = {
    revision: 0,
    audio: { open: false, deviceId: "" },
    video: { open: false, deviceId: "" },
    sharing: false,
    busy: { audio: false, video: false, screen: false },
    errors: { audio: "", video: "", screen: "" },
  };

  /**
   * 标记设备会话已挂载，允许后续采集请求。
   * @returns 无返回值。
   */
  activate(): void {
    this.active = true;
  }

  /**
   * 读取当前不可变快照，供 React 订阅。
   * @returns 当前设备与错误状态快照。
   */
  read = (): MediaSnapshot => this.snapshot;

  /**
   * 订阅媒体状态变化通知。
   * @param listener 状态变更回调函数。
   * @returns 取消订阅函数。
   */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /**
   * 合并并发布新快照，通知轨道同步与视图更新。
   * @param patch 需要更新的局部状态字段。
   * @returns 无返回值。
   */
  update(patch: Partial<MediaSnapshot>): void {
    this.snapshot = {
      ...this.snapshot,
      ...patch,
      revision: this.snapshot.revision + 1,
    };
    this.listeners.forEach((listener) => listener());
  }

  /**
   * 清除指定设备或屏幕共享的报错文案。
   * @param kind 需要清理报错的媒体类型。
   * @returns 无返回值。
   */
  clearError = (kind: MediaToggleKind | "screen"): void => {
    if (!this.snapshot.errors[kind]) return;
    this.update({ errors: { ...this.snapshot.errors, [kind]: "" } });
  };

  /**
   * 清除所有设备及屏幕共享的报错文案（例如从准备页进入会中时）。
   * @returns 无返回值。
   */
  clearAllErrors = (): void => {
    const { errors } = this.snapshot;
    if (!errors.audio && !errors.video && !errors.screen) return;
    this.update({ errors: { audio: "", video: "", screen: "" } });
  };

  /**
   * 按媒体类型替换正在发送的轨道。
   * @param kind 设备类型。
   * @param next 发送的新轨道或空值。
   * @returns 无返回值。
   */
  replace(kind: MediaToggleKind, next: MediaStreamTrack | null): void {
    this.stream
      .getTracks()
      .filter((track) => track.kind === kind)
      .forEach((track) => {
        this.stream.removeTrack(track);
      });
    if (next) this.stream.addTrack(next);
  }

  /**
   * 失效所有异步权限结果并释放已持有的设备轨道。
   * @returns 无返回值。
   */
  release = (): void => {
    this.active = false;
    this.generation++;
    const tracks = new Set([
      ...this.stream.getTracks(),
      this.camera,
      this.screen,
    ]);
    tracks.forEach((track) => {
      if (!track) return;
      track.onended = null;
      track.stop();
      this.stream.removeTrack(track);
    });
    this.camera = null;
    this.screen = null;
    this.update({
      audio: { open: false, deviceId: "" },
      video: { open: false, deviceId: "" },
      sharing: false,
      busy: { audio: false, video: false, screen: false },
    });
  };
}

/**
 * 将浏览器媒体采集异常转换为用户可据此恢复操作的中文说明。
 * @param error 浏览器抛出的错误对象。
 * @returns 可直接展示给用户的错误提示。
 */
export function describeMediaError(error: unknown): string {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError") {
    return "权限未获允许，请在浏览器地址栏允许设备访问后重试，也可以仅收听入会。";
  }
  if (name === "NotFoundError") {
    return "未找到该设备，请连接设备后重试；不影响使用另一种设备。";
  }
  if (name === "NotReadableError") {
    return "设备可能被其他应用占用，请关闭占用程序后重试。";
  }
  if (name === "OverconstrainedError") {
    return "所选设备已不可用，请选择其他设备。";
  }
  return "无法访问设备，请确认使用 HTTPS 或 localhost，并检查浏览器是否支持。";
}
