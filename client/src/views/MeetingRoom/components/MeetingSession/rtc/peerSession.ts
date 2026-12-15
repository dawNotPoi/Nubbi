import Peer from "simple-peer";
import type {
  MeetingSignal,
  PeerConnectionStatus,
  PeerNegotiation,
} from "./connectionTypes";
import { rememberPeerTracks, syncPeerTracks } from "./peerTracks";

/** 单连接采样得到的脱敏链路指标。 */
export type PeerSampledStats = {
  route?: PeerConnectionStatus["route"];
  rttMs?: number;
};

/** 单连接只报告媒体事件和故障，不自行持有统计轮询定时器或修改房间成员。 */
type PeerSessionOptions = {
  negotiation: PeerNegotiation;
  localId: string;
  stream: MediaStream | null;
  iceServers: RTCIceServer[];
  send: (signal: MeetingSignal) => void;
  onStream: (stream: MediaStream | null) => void;
  onConnected: () => void;
  onDisconnected: () => void;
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

/**
 * 从已选中的候选对读取直连/中继类型与往返延迟（RTT）；不返回候选地址或端口。
 * @param reports simple-peer 归一化后的统计记录。
 * @returns 脱敏后的路径类型与往返毫秒数。
 */
function readConnectionStats(
  reports: Record<string, unknown>[],
): PeerSampledStats {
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
 * 管理单条媒体连接的建立、短断检测、按需单次统计读取和资源释放。
 * 统计轮询由上层 PeerNetwork 统一批量调度，消除 N-1 个分散定时器。
 */
export class PeerSession {
  /** 底层连接，仅供上层读取存活状态和同步媒体轨道。 */
  readonly peer: Peer.Instance;
  /** 创建后不再变更；新代次必须创建新实例。 */
  readonly negotiation: PeerNegotiation;
  private isDisposed = false;
  private hasFailed = false;
  private isConnected = false;
  private isIceDisrupted = false;
  private connectionTimeout: ReturnType<typeof setTimeout> | undefined;
  private disruptionTimeout: ReturnType<typeof setTimeout> | undefined;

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
    this.connectionTimeout = setTimeout(
      () => this.fail(),
      CONNECTION_TIMEOUT_MS,
    );
    this.registerPeerEvents();
  }

  /**
   * 当前连接是否处于可采样的健康连通状态。
   * @returns 是否已连通且未处于销毁、失败或 ICE 中断状态。
   */
  isHealthyConnected(): boolean {
    return (
      !this.isDisposed &&
      !this.hasFailed &&
      this.isConnected &&
      !this.isIceDisrupted
    );
  }

  /**
   * 单次异步读取当前连接的路径类型与往返延迟，供 PeerNetwork 批量并发调用。
   * @returns 脱敏统计结果，连接不可用或读取失败时返回 null。
   */
  sampleStats(): Promise<PeerSampledStats | null> {
    if (!this.isHealthyConnected()) return Promise.resolve(null);
    const peerWithStats = this.peer as PeerWithStats;
    return new Promise((resolve) => {
      peerWithStats.getStats((error, reports) => {
        if (error || !this.isHealthyConnected() || !reports) {
          resolve(null);
          return;
        }
        resolve(readConnectionStats(reports));
      });
    });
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
    this.peer.on("error", () => this.fail());
    this.peer.on("close", () => this.fail());
  }

  /**
   * ICE 暂时断开时保留连接，给底层网络一个短暂恢复窗口。
   * @param state simple-peer 发布的 ICE 状态。
   * @returns 无返回值。
   */
  private handleIceStateChange(state: string): void {
    if (this.isDisposed) return;
    if (state === "connected" || state === "completed") {
      const wasDisrupted = this.isIceDisrupted;
      this.isIceDisrupted = false;
      clearTimeout(this.disruptionTimeout);
      this.disruptionTimeout = undefined;
      if (this.isConnected && wasDisrupted) {
        this.options.onConnected();
      }
      return;
    }

    if (state === "disconnected" && !this.disruptionTimeout) {
      this.isIceDisrupted = true;
      this.options.onDisconnected();
      this.disruptionTimeout = setTimeout(
        () => this.fail(),
        ICE_DISRUPTION_GRACE_MS,
      );
    } else if (state === "failed") {
      this.fail();
    }
  }

  /**
   * 媒体和数据通道握手完成后通知上层立即执行首次统计采样并纳入批量周期。
   * @returns 无返回值。
   */
  private markConnected(): void {
    if (this.isDisposed || this.hasFailed) return;
    this.isConnected = true;
    this.isIceDisrupted = false;
    clearTimeout(this.connectionTimeout);
    this.options.onConnected();
  }

  /**
   * 主动销毁和故障退出共用的计时器清理入口。
   * @returns 无返回值。
   */
  private clearTimeouts(): void {
    clearTimeout(this.connectionTimeout);
    clearTimeout(this.disruptionTimeout);
  }

  /**
   * 将当前代次标记为失败，释放底层连接，然后通知上层安排恢复。
   * @returns 无返回值。
   */
  private fail(): void {
    if (this.isDisposed || this.hasFailed) return;
    this.hasFailed = true;
    this.clearTimeouts();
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
      this.fail();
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
      this.fail();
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
