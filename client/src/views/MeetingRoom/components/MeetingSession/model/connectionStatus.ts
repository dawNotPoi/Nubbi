/** 入会阶段，不以信令连接成功代替真正加入房间。 */
export type MeetingConnectionStatus = "connecting" | "joined" | "reconnecting" | "failed";

/** 触发正黄色延迟波动提醒的往返延迟阈值（毫秒）。 */
export const HIGH_LATENCY_MS = 150;

/** 极简连接状态的视觉语义色阶：正常绿、延迟正黄、掉线与异常红。 */
export type ConnectionVisualTone = "good" | "warning" | "danger";

/** 顶栏与悬浮胶囊共用的连接信号图标形态。 */
export type ConnectionSignalKind = "bars-full" | "bars-medium" | "reconnecting" | "offline";

/** 用于派生极简连接展示状态的实时网络快照。 */
export type ConnectionStatusSnapshot = {
  status: MeetingConnectionStatus;
  pingMs: number | null;
  route?: "direct" | "relay";
  error: string;
};

/** 顶栏连接状态子组件所需的低频信令阶段控制参数。 */
export type ConnectionPhaseControl = {
  status: MeetingConnectionStatus;
  error: string;
  pingRoom: () => Promise<number | null>;
  onRetry: () => void;
};

/** 舞台顶部悬浮掉线提示胶囊的模型。 */
export type ConnectionCapsuleModel = {
  icon: "reconnecting" | "offline";
  text: string;
  canRetry: boolean;
};

/** 供顶栏按钮、极简浮卡与舞台悬浮胶囊消费的派生展示模型。 */
export type DerivedConnectionStatus = {
  tone: ConnectionVisualTone;
  icon: ConnectionSignalKind;
  triggerText: string;
  isNumericTrigger: boolean;
  isOffline: boolean;
  popoverTitle: string;
  pingText: string;
  description: string;
  canRetry: boolean;
  capsule: ConnectionCapsuleModel | null;
};

/**
 * 仅根据低频信令连接阶段派生舞台悬浮掉线胶囊，不订阅高频 RTT 以避免舞台重渲染。
 * @param status 当前会议信令连接阶段。
 * @returns 掉线或重连时的悬浮胶囊模型，正常在线或初次连接中返回 null。
 */
export function deriveConnectionCapsule(
  status: MeetingConnectionStatus,
): ConnectionCapsuleModel | null {
  if (status === "failed") {
    return {
      icon: "offline",
      text: "连接异常",
      canRetry: true,
    };
  }
  if (status === "reconnecting") {
    return {
      icon: "reconnecting",
      text: "网络已断开，正在重连…",
      canRetry: false,
    };
  }
  return null;
}

/**
 * 将底层信令状态、实时 Ping 与连接路径收敛为极简三态展示模型。
 * @param snapshot 当前会议信令状态、往返延迟、直连/中继与错误文案。
 * @returns 顶栏触发器、极简浮卡及舞台悬浮掉线胶囊所需的全部字段。
 */
export function deriveConnectionStatus(
  snapshot: ConnectionStatusSnapshot,
): DerivedConnectionStatus {
  const { status, pingMs, route, error } = snapshot;

  if (status === "failed") {
    return {
      tone: "danger",
      icon: "offline",
      triggerText: "连接异常",
      isNumericTrigger: false,
      isOffline: true,
      popoverTitle: "连接异常",
      pingText: "-- ms",
      description: error || "与会议服务器连接已中断",
      canRetry: true,
      capsule: {
        icon: "offline",
        text: "连接异常",
        canRetry: true,
      },
    };
  }

  if (status === "reconnecting") {
    return {
      tone: "danger",
      icon: "reconnecting",
      triggerText: "重连中…",
      isNumericTrigger: false,
      isOffline: false,
      popoverTitle: "正在重连",
      pingText: "-- ms",
      description: "网络已断开，正在恢复连接…",
      canRetry: false,
      capsule: {
        icon: "reconnecting",
        text: "网络已断开，正在重连…",
        canRetry: false,
      },
    };
  }

  if (status === "connecting") {
    return {
      tone: "good",
      icon: "bars-full",
      triggerText: "连接中…",
      isNumericTrigger: false,
      isOffline: false,
      popoverTitle: "正在连接",
      pingText: "-- ms",
      description: "正在接入会议服务器…",
      canRetry: false,
      capsule: null,
    };
  }

  if (pingMs !== null && pingMs >= HIGH_LATENCY_MS) {
    return {
      tone: "warning",
      icon: "bars-medium",
      triggerText: `${pingMs} ms`,
      isNumericTrigger: true,
      isOffline: false,
      popoverTitle: "网络波动",
      pingText: `${pingMs} ms`,
      description: "当前网络延迟较高，可能出现轻微卡顿",
      canRetry: false,
      capsule: null,
    };
  }

  return {
    tone: "good",
    icon: "bars-full",
    triggerText: pingMs !== null ? `${pingMs} ms` : "网络良好",
    isNumericTrigger: pingMs !== null,
    isOffline: false,
    popoverTitle: "网络良好",
    pingText: pingMs !== null ? `${pingMs} ms` : "测量中…",
    description:
      route === "relay"
        ? "连接稳定 · 音视频中继"
        : route === "direct"
          ? "连接稳定 · 音视频直连"
          : "连接稳定 · 信令已连接",
    canRetry: false,
    capsule: null,
  };
}
