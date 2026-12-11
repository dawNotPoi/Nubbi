import Peer from "simple-peer";
import type {
  MeetingSignal,
  PeerConnectionStatus,
  PeerNegotiation,
} from "./connectionTypes";
import { rememberPeerTracks, syncPeerTracks } from "./peerTracks";

/** 单连接只报告媒体事件和故障，不自行决定重试次数或更新房间成员。 */
type PeerSessionOptions = {
  negotiation: PeerNegotiation;
  localId: string;
  stream: MediaStream | null;
  iceServers: RTCIceServer[];
  send: (signal: MeetingSignal) => void;
  onStream: (stream: MediaStream | null) => void;
  onStatus: (status: Omit<PeerConnectionStatus, "attempts">) => void;
  onFailure: () => void;
};

/** simple-peer 的运行时统计接口；候选原始字段不进入外部状态。 */
type PeerWithStats = Peer.Instance & {
  getStats: (
    callback: (error: Error | null, reports: Record<string, unknown>[]) => void,
  ) => void;
};

const CONNECTION_TIMEOUT_MS = 20_000;
const ICE_DISRUPTION_GRACE_MS = 5_000;
const STATS_POLL_INTERVAL_MS = 5_000;

/**
 * 从已选中的候选对读取直连/中继类型与往返延迟（RTT）；不返回候选地址或端口。
 * @param reports simple-peer 归一化后的统计记录。
 * @returns 脱敏后的路径类型与往返毫秒数。
 */
function readConnectionStats(reports: Record<string, unknown>[]): {
  route?: PeerConnectionStatus["route"];
  rttMs?: number;
} {
  const selectedPair = reports.find(
    (report) =>
      report.type === "candidate-pair" &&
      (report.selected === true ||
        (report.nominated === true && report.state === "succeeded")),
  );
  if (!selectedPair) return {};

  const localCandidate = reports.find(
    (report) => report.id === selectedPair.localCandidateId,
  );
  const remoteCandidate = reports.find(
    (report) => report.id === selectedPair.remoteCandidateId,
  );
  const route =
    localCandidate && remoteCandidate
      ? localCandidate.candidateType === "relay" ||
        remoteCandidate.candidateType === "relay"
        ? "relay"
        : "direct"
      : undefined;

  const rawRtt = selectedPair.currentRoundTripTime;
  const rttMs =
    typeof rawRtt === "number" && Number.isFinite(rawRtt) && rawRtt >= 0
      ? Math.max(1, Math.round(rawRtt * 1000))
      : undefined;

  return { route, rttMs };
}

/**
 * 管理单条媒体连接的建立、短断检测、周期统计读取和资源释放。
 * 故障最多上报一次；是否重建以及重建哪个代次由 PeerNetwork 决定。
 */
export class PeerSession {
  /** 底层连接，仅供上层读取存活状态和同步媒体轨道。 */
  readonly peer: Peer.Instance;
  /** 创建后不再变更；新代次必须创建新实例。 */
  readonly negotiation: PeerNegotiation;
  private readonly startedAt = performance.now();
  private isDisposed = false;
  private hasFailed = false;
  private isConnected = false;
  private connectionDurationMs: number | undefined;
  private connectionTimeout: ReturnType<typeof setTimeout> | undefined;
  private disruptionTimeout: ReturnType<typeof setTimeout> | undefined;
  private statsInterval: ReturnType<typeof setInterval> | undefined;

  /**
   * @param options 双方身份、ICE 配置和由上层检查所有权的回调。
   */
  constructor(private readonly options: PeerSessionOptions) {
    this.negotiation = options.negotiation;
    this.peer = new Peer({
      initiator: options.localId === this.negotiation.initiatorId,
      trickle: true,
      stream: options.stream || undefined,
      config: { iceServers: options.iceServers },
    });
    rememberPeerTracks(this.peer, options.stream);
    this.publishStatus("connecting", "正在建立媒体连接");
    this.connectionTimeout = setTimeout(
      () => this.fail("媒体建连超时"),
      CONNECTION_TIMEOUT_MS,
    );
    this.registerPeerEvents();
  }

  /**
   * 集中绑定底层 WebRTC 事件，保持构造流程只描述初始化步骤。
   * @returns 无返回值。
   */
  private registerPeerEvents(): void {
    this.peer.on("signal", (signal) => {
      if (this.isDisposed) return;
      this.options.send({
        senderId: this.options.localId,
        connectionId: this.negotiation.connectionId,
        signal,
      });
    });
    this.peer.on("stream", (stream) => {
      if (!this.isDisposed) this.options.onStream(stream);
    });
    this.peer.on("track", (_track, stream) => {
      if (!this.isDisposed && stream) this.options.onStream(stream);
    });
    this.peer.on("connect", () => this.markConnected());
    this.peer.on("iceStateChange", (state: string) =>
      this.handleIceStateChange(state),
    );
    this.peer.on("error", () => this.fail("媒体连接异常"));
    this.peer.on("close", () => this.fail("媒体连接已关闭"));
  }

  /**
   * ICE 暂时断开时保留连接，给底层网络一个短暂恢复窗口。
   * @param state simple-peer 发布的 ICE 状态。
   * @returns 无返回值。
   */
  private handleIceStateChange(state: string): void {
    if (this.isDisposed) return;
    if (state === "connected" || state === "completed") {
      clearTimeout(this.disruptionTimeout);
      this.disruptionTimeout = undefined;
      if (this.isConnected) {
        this.publishStatus("connected", "媒体已连接");
        this.refreshConnectionStats();
      }
      return;
    }

    if (state === "disconnected" && !this.disruptionTimeout) {
      this.publishStatus("recovering", "媒体网络暂时中断");
      this.disruptionTimeout = setTimeout(
        () => this.fail("媒体网络恢复超时"),
        ICE_DISRUPTION_GRACE_MS,
      );
    } else if (state === "failed") {
      this.fail("ICE 连接失败");
    }
  }

  /**
   * 媒体和数据通道握手完成后固定建连耗时，并启动延迟与路径统计轮询。
   * @returns 无返回值。
   */
  private markConnected(): void {
    if (this.isDisposed || this.hasFailed) return;
    this.isConnected = true;
    this.connectionDurationMs = performance.now() - this.startedAt;
    clearTimeout(this.connectionTimeout);
    this.publishStatus("connected", "媒体已连接");
    this.refreshConnectionStats();
    if (!this.statsInterval) {
      this.statsInterval = setInterval(
        () => this.refreshConnectionStats(),
        STATS_POLL_INTERVAL_MS,
      );
    }
  }

  /**
   * 异步读取当前连接的路径类型与往返延迟，晚于销毁或失败的结果直接丢弃。
   * @returns 无返回值。
   */
  private refreshConnectionStats(): void {
    if (this.isDisposed || this.hasFailed || !this.isConnected) return;
    const peerWithStats = this.peer as PeerWithStats;
    peerWithStats.getStats((error, reports) => {
      if (error || this.isDisposed || this.hasFailed || !reports) return;
      const { route, rttMs } = readConnectionStats(reports);
      if (!route && rttMs === undefined) return;
      this.options.onStatus({
        state: "connected",
        reason: "媒体已连接",
        elapsedMs: this.connectionDurationMs ?? 0,
        route,
        rttMs,
      });
    });
  }

  /**
   * 发布当前连接的精简状态快照。
   * @param state 当前媒体状态。
   * @param reason 不含底层敏感数据的固定文案。
   * @returns 无返回值。
   */
  private publishStatus(
    state: PeerConnectionStatus["state"],
    reason: string,
  ): void {
    const elapsedMs =
      state === "connected"
        ? this.connectionDurationMs ?? 0
        : performance.now() - this.startedAt;
    this.options.onStatus({ state, reason, elapsedMs });
  }

  /**
   * 主动销毁和故障退出共用的计时器清理入口。
   * @returns 无返回值。
   */
  private clearTimeouts(): void {
    clearTimeout(this.connectionTimeout);
    clearTimeout(this.disruptionTimeout);
    clearInterval(this.statsInterval);
    this.statsInterval = undefined;
  }

  /**
   * 将当前代次标记为失败，释放底层连接，然后通知上层安排恢复。
   * @param reason 可以公开展示的失败原因。
   * @returns 无返回值。
   */
  private fail(reason: string): void {
    if (this.isDisposed || this.hasFailed) return;
    this.hasFailed = true;
    this.clearTimeouts();
    this.publishStatus("recovering", reason);
    this.options.onStream(null);
    this.peer.destroy();
    this.options.onFailure();
  }

  /**
   * 投递已经由上层校验过连接代次的 WebRTC 信令数据。
   * @param signal 已校验代次的信令包。
   * @returns 无返回值。
   */
  accept(signal: Peer.SignalData): void {
    if (this.isDisposed || this.hasFailed) return;
    try {
      this.peer.signal(signal);
    } catch {
      this.fail("媒体协商失败");
    }
  }

  /**
   * 同步最新本地媒体流轨道到当前连接。
   * @param stream 身份稳定的本地媒体流。
   * @returns 无返回值。
   */
  update(stream: MediaStream): void {
    if (this.isDisposed || this.hasFailed) return;
    try {
      syncPeerTracks(this.peer, stream);
    } catch {
      this.fail("媒体轨道同步失败");
    }
  }

  /**
   * 主动销毁当前媒体连接；不触发自动恢复，也不停止外部持有的本地设备轨道。
   * @returns 无返回值。
   */
  dispose(): void {
    this.isDisposed = true;
    this.clearTimeouts();
    this.peer.destroy();
  }
}
