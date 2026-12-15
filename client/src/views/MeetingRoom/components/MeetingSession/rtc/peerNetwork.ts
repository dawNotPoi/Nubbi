import type { Socket } from "socket.io-client";
import type {
  MeetingSignal,
  PeerConnectionStatus,
  PeerNegotiation,
} from "./connectionTypes";
import { MEETING_EVENTS } from "./events";
import { PeerSession } from "./peerSession";
import { requestAcknowledgement } from "./requestAcknowledgement";

/** 供上层将采样到的单人 RTT 与汇总指标点对点写入细粒度原子的接收器。 */
export type PeerTelemetrySink = {
  setPeerRtt: (peerId: string, rttMs: number | null) => void;
  removePeer: (peerId: string) => void;
  setSummary: (summary: {
    rttMs: number | null;
    route?: PeerConnectionStatus["route"];
  }) => void;
  computeSummaryRtt: (rtts: number[]) => number | null;
  resetAll: (peerIds: Iterable<string>) => void;
};

/** 外部只提供信令入口、远端流订阅和细粒度遥测接收器。 */
type PeerNetworkOptions = {
  socket: () => Socket | null;
  onStreams: (streams: Record<string, MediaStream>) => void;
  telemetry: PeerTelemetrySink;
};

/** 请求完成不等于协商获准；失败响应不包含连接信息或临时凭证。 */
type NegotiationResponse =
  | { ok: true; session: PeerNegotiation; iceServers: RTCIceServer[] }
  | { ok: false };

const MAX_RECOVERY_ATTEMPTS = 3;
const MAX_PENDING_SESSIONS = 64;
const MAX_PENDING_SIGNALS = 128;
const RECOVERY_BASE_DELAY_MS = 1_000;
const RECOVERY_JITTER_MS = 300;
const BATCH_STATS_INTERVAL_MS = 5_000;

/**
 * 协调整个房间的媒体连接与单一 5s 批量 RTT 采样（前台按需运行、后台自动休眠）。
 * 单条连接交给 PeerSession，采样结果点对点推入细粒度原子而不触发整树重渲染。
 */
export class PeerNetwork {
  private readonly sessionsByPeerId = new Map<string, PeerSession>();
  private memberIds = new Set<string>();
  private readonly failedPeerIds = new Set<string>();
  private remoteStreams: Record<string, MediaStream> = {};
  private readonly recoveryAttempts = new Map<string, number>();
  private readonly recoveryTimers = new Map<
    string,
    ReturnType<typeof setTimeout>
  >();
  /** 服务端主动下发新代次时立即结束对应请求，迟到的确认不能再影响后续重试。 */
  private readonly negotiationRequests = new Map<string, symbol>();
  private readonly pendingNegotiations = new Map<string, PeerNegotiation>();
  private pendingSignals: MeetingSignal[] = [];
  private iceServers: RTCIceServer[] = [];
  private localStream: MediaStream | null = null;
  private isReady = false;
  private statsTimer: ReturnType<typeof setInterval> | undefined;
  private listeningVisibility = false;
  private samplingInFlight = false;
  /** 全量重置时递增，用来忽略上一个房间生命周期的异步回调。 */
  private lifecycleVersion = 0;

  private readonly handleVisibilityChange = (): void => {
    this.syncStatsScheduler();
    if (this.isDocumentVisible() && this.hasConnectedPeers()) {
      void this.sampleAllConnectedPeers();
    }
  };

  /**
   * @param options 最新 Socket 访问器、远端流接收器与遥测原子写入器。
   */
  constructor(private readonly options: PeerNetworkOptions) {}

  /**
   * 入会授权完成后恢复协商；不会重建仍然健康的媒体连接。
   * @param iceServers 本成员的 STUN 配置和 TURN 临时凭证。
   * @returns 无返回值。
   */
  configure(iceServers: RTCIceServer[]): void {
    this.iceServers = iceServers;
    this.isReady = true;
    this.ensureVisibilityListener();
    for (const negotiation of this.pendingNegotiations.values()) {
      this.acceptSession(negotiation);
    }
    this.pendingNegotiations.clear();
    this.syncStatsScheduler();
  }

  /**
   * 暂停协商，保留已有状态。
   * @returns 无返回值。
   */
  suspend(): void {
    this.isReady = false;
  }

  /**
   * 用服务端成员快照补齐或移除连接，不把快照当作重新建连指令。
   * @param peerIds 当前房间全部成员的 Socket ID。
   * @returns 无返回值。
   */
  reconcile(peerIds: string[]): void {
    const localPeerId = this.options.socket()?.id;
    const nextMemberIds = new Set(
      peerIds.filter((peerId) => peerId !== localPeerId),
    );
    for (const peerId of this.memberIds) {
      if (!nextMemberIds.has(peerId)) this.remove(peerId);
    }
    this.memberIds = nextMemberIds;

    for (const peerId of nextMemberIds) {
      const session = this.sessionsByPeerId.get(peerId);
      if (this.failedPeerIds.has(peerId) || this.recoveryTimers.has(peerId)) {
        continue;
      }
      if (!session || session.peer.destroyed) {
        void this.requestNegotiation(peerId, session?.negotiation.connectionId);
      }
    }
    this.syncStatsScheduler();
  }

  /**
   * 判断当前浏览器文档是否处于前台可见状态。
   * @returns 标签页可见时返回 true。
   */
  private isDocumentVisible(): boolean {
    return (
      typeof document === "undefined" || document.visibilityState === "visible"
    );
  }

  /**
   * 判断当前是否存在至少一条可采样的已连通远端连接。
   * @returns 存在健康连接时返回 true。
   */
  private hasConnectedPeers(): boolean {
    for (const session of this.sessionsByPeerId.values()) {
      if (session.isHealthyConnected()) return true;
    }
    return false;
  }

  /**
   * 按需绑定页面可见性监听，会话重置时自动解绑以避免全局监听器泄漏。
   * @returns 无返回值。
   */
  private ensureVisibilityListener(): void {
    if (this.listeningVisibility || typeof document === "undefined") return;
    document.addEventListener("visibilitychange", this.handleVisibilityChange);
    this.listeningVisibility = true;
  }

  /**
   * 解绑页面可见性监听。
   * @returns 无返回值。
   */
  private removeVisibilityListener(): void {
    if (!this.listeningVisibility || typeof document === "undefined") return;
    document.removeEventListener(
      "visibilitychange",
      this.handleVisibilityChange,
    );
    this.listeningVisibility = false;
  }

  /**
   * 启停唯一的 5s 批量统计定时器：无已连通远端或页面切至后台时自动停表休眠。
   * @returns 无返回值。
   */
  private syncStatsScheduler(): void {
    const hasConnected = this.hasConnectedPeers();
    if (!hasConnected) {
      this.options.telemetry.setSummary({ rttMs: null, route: undefined });
    }
    const shouldRun = hasConnected && this.isDocumentVisible();
    if (shouldRun && !this.statsTimer) {
      this.statsTimer = setInterval(() => {
        void this.sampleAllConnectedPeers();
      }, BATCH_STATS_INTERVAL_MS);
    } else if (!shouldRun && this.statsTimer) {
      clearInterval(this.statsTimer);
      this.statsTimer = undefined;
    }
  }

  /**
   * 一次性并发采样所有已连通远端连接的 RTT 与路径，并汇总本机下中位数指标。
   * @returns 采样并发布完成。
   */
  private async sampleAllConnectedPeers(): Promise<void> {
    if (this.samplingInFlight) return;
    const entries = [...this.sessionsByPeerId.entries()].filter(([, session]) =>
      session.isHealthyConnected(),
    );
    if (entries.length === 0) {
      this.options.telemetry.setSummary({ rttMs: null, route: undefined });
      return;
    }

    this.samplingInFlight = true;
    const lifecycleVersion = this.lifecycleVersion;
    try {
      const results = await Promise.all(
        entries.map(async ([peerId, session]) => ({
          peerId,
          session,
          stats: await session.sampleStats(),
        })),
      );
      if (lifecycleVersion !== this.lifecycleVersion) return;

      const validRtts: number[] = [];
      let hasRelay = false;
      let hasDirect = false;

      for (const { peerId, session, stats } of results) {
        if (this.sessionsByPeerId.get(peerId) !== session) continue;
        const rttMs = stats?.rttMs ?? null;
        this.options.telemetry.setPeerRtt(peerId, rttMs);
        if (rttMs !== null) validRtts.push(rttMs);
        if (stats?.route === "relay") hasRelay = true;
        else if (stats?.route === "direct") hasDirect = true;
      }

      const route: PeerConnectionStatus["route"] = hasRelay
        ? "relay"
        : hasDirect
          ? "direct"
          : undefined;
      this.options.telemetry.setSummary({
        rttMs: this.options.telemetry.computeSummaryRtt(validRtts),
        route,
      });
    } finally {
      this.samplingInFlight = false;
    }
  }

  /**
   * 向服务端申请唯一连接代次，同一成员只保留一个在途协商请求。
   * @param peerId 要连接的成员。
   * @param expectedConnectionId 只替换这个旧代次，避免双方同时重建时互相抢占。
   * @returns 请求处理结束；迟到响应不修改已重置的房间。
   */
  private async requestNegotiation(
    peerId: string,
    expectedConnectionId?: string,
  ): Promise<void> {
    const socket = this.options.socket();
    if (!this.isReady || !socket?.connected) return;
    if (this.negotiationRequests.has(peerId) || !this.memberIds.has(peerId)) {
      return;
    }

    const request = Symbol();
    this.negotiationRequests.set(peerId, request);
    const response = await requestAcknowledgement<NegotiationResponse>(
      socket,
      MEETING_EVENTS.RTC_NEGOTIATE,
      { targetId: peerId, expectedConnectionId },
    );

    if (this.negotiationRequests.get(peerId) !== request) return;
    this.negotiationRequests.delete(peerId);
    if (!this.memberIds.has(peerId)) return;

    if (response.ok && response.value.ok) {
      this.acceptSession(response.value.session, response.value.iceServers);
    } else {
      this.scheduleRecovery(peerId);
    }
  }

  /**
   * 应用服务端协商结果；重复或旧版本通知不能替换当前连接。
   * @param negotiation 双方共享的连接代次和唯一发起方。
   * @param iceServers 当前成员刷新后的临时 ICE 配置。
   * @returns 无返回值。
   */
  acceptSession(
    negotiation: PeerNegotiation,
    iceServers?: RTCIceServer[],
  ): void {
    const localPeerId = this.options.socket()?.id;
    const peerId = negotiation.peerIds.find(
      (memberId) => memberId !== localPeerId,
    );
    if (!localPeerId || !peerId || !negotiation.peerIds.includes(localPeerId)) {
      return;
    }

    if (!this.isReady) {
      this.bufferNegotiation(peerId, negotiation);
      return;
    }

    this.memberIds.add(peerId);
    const previousSession = this.sessionsByPeerId.get(peerId);
    if (
      previousSession &&
      previousSession.negotiation.revision >= negotiation.revision
    ) {
      return;
    }

    // 双方都会收到协商通知。新代次生效后，原请求即使未收到确认也无需重建。
    this.negotiationRequests.delete(peerId);
    if (iceServers) this.iceServers = iceServers;
    previousSession?.dispose();
    this.failedPeerIds.delete(peerId);
    this.updateRemoteStream(peerId, null);
    this.clearRecoveryTimer(peerId);

    let nextSession: PeerSession;
    try {
      nextSession = this.createSession(peerId, localPeerId, negotiation);
    } catch {
      this.failedPeerIds.add(peerId);
      return;
    }
    this.sessionsByPeerId.set(peerId, nextSession);
    this.deliverPendingSignals(peerId, nextSession);
  }

  /**
   * 在授权就绪前暂存最新版本的协商通知，超出上限后不再无限累积。
   * @param peerId 远端成员。
   * @param negotiation 待应用的协商结果。
   * @returns 无返回值。
   */
  private bufferNegotiation(
    peerId: string,
    negotiation: PeerNegotiation,
  ): void {
    const previousNegotiation = this.pendingNegotiations.get(peerId);
    const isNewer =
      !previousNegotiation ||
      previousNegotiation.revision < negotiation.revision;
    if (this.pendingNegotiations.size < MAX_PENDING_SESSIONS && isNewer) {
      this.pendingNegotiations.set(peerId, negotiation);
    }
  }

  /**
   * 把单连接事件接入房间状态，同时隔离已被替换的连接回调。
   * @param peerId 远端成员。
   * @param localPeerId 本次协商使用的本地 Socket 身份。
   * @param negotiation 服务端签发的连接信息。
   * @returns 尚未登记到房间映射中的连接实例。
   */
  private createSession(
    peerId: string,
    localPeerId: string,
    negotiation: PeerNegotiation,
  ): PeerSession {
    const lifecycleVersion = this.lifecycleVersion;
    const ownsCurrentSession = (): boolean => {
      const activeSession = this.sessionsByPeerId.get(peerId);
      return (
        lifecycleVersion === this.lifecycleVersion &&
        activeSession?.negotiation.connectionId === negotiation.connectionId
      );
    };

    return new PeerSession({
      negotiation,
      localId: localPeerId,
      iceServers: this.iceServers,
      stream: this.localStream,
      send: (signal) => {
        const socket = this.options.socket();
        if (
          !ownsCurrentSession() ||
          !socket?.connected ||
          socket.id !== localPeerId
        ) {
          return;
        }
        socket.emit(MEETING_EVENTS.RTC_SIGNAL, {
          targetId: peerId,
          connectionId: signal.connectionId,
          signal: signal.signal,
        });
      },
      onStream: (stream) => {
        if (ownsCurrentSession()) this.updateRemoteStream(peerId, stream);
      },
      onConnected: () => {
        if (!ownsCurrentSession()) return;
        this.clearRecoveryTimer(peerId);
        this.recoveryAttempts.delete(peerId);
        this.failedPeerIds.delete(peerId);
        this.syncStatsScheduler();
        if (this.isDocumentVisible()) {
          void this.sampleAllConnectedPeers();
        }
      },
      onDisconnected: () => {
        if (!ownsCurrentSession()) return;
        this.options.telemetry.setPeerRtt(peerId, null);
        this.syncStatsScheduler();
        if (this.isDocumentVisible() && this.hasConnectedPeers()) {
          void this.sampleAllConnectedPeers();
        }
      },
      onFailure: () => {
        if (!ownsCurrentSession()) return;
        this.options.telemetry.setPeerRtt(peerId, null);
        this.syncStatsScheduler();
        if (this.isDocumentVisible() && this.hasConnectedPeers()) {
          void this.sampleAllConnectedPeers();
        }
        this.scheduleRecovery(peerId);
      },
    });
  }

  /**
   * 把缓存中属于新连接代次的信令投递出去并丢弃旧包。
   * @param peerId 远端成员。
   * @param session 已登记的新连接。
   * @returns 无返回值。
   */
  private deliverPendingSignals(peerId: string, session: PeerSession): void {
    const bufferedSignals = this.pendingSignals;
    this.pendingSignals = bufferedSignals.filter(
      (signal) => signal.senderId !== peerId,
    );
    for (const signal of bufferedSignals) {
      if (
        signal.senderId === peerId &&
        signal.connectionId === session.negotiation.connectionId
      ) {
        session.accept(signal.signal);
      }
    }
  }

  /**
   * 投递收到的 WebRTC 信令，先于协商通知到达的信令只做有限缓存。
   * @param signal 带连接代次的信令。
   * @returns 无返回值。
   */
  acceptSignal(signal: MeetingSignal): void {
    const session = this.sessionsByPeerId.get(signal.senderId);
    if (session?.negotiation.connectionId === signal.connectionId) {
      session.accept(signal.signal);
      return;
    }
    if (this.pendingSignals.length < MAX_PENDING_SIGNALS) {
      this.pendingSignals.push(signal);
    }
  }

  /**
   * 按指数退避安排单成员下一次协商，不影响房间其他成员。
   * @param peerId 失败的成员。
   * @returns 无返回值。
   */
  private scheduleRecovery(peerId: string): void {
    if (!this.memberIds.has(peerId) || this.recoveryTimers.has(peerId)) return;
    const failedSession = this.sessionsByPeerId.get(peerId);
    if (failedSession?.isHealthyConnected()) return;
    const attempts = this.recoveryAttempts.get(peerId) ?? 0;
    if (attempts >= MAX_RECOVERY_ATTEMPTS) {
      this.failedPeerIds.add(peerId);
      return;
    }

    this.recoveryAttempts.set(peerId, attempts + 1);
    const retryDelayMs =
      RECOVERY_BASE_DELAY_MS * 2 ** attempts +
      Math.random() * RECOVERY_JITTER_MS;
    const timer = setTimeout(() => {
      this.recoveryTimers.delete(peerId);
      if (this.sessionsByPeerId.get(peerId) !== failedSession) return;
      if (failedSession?.isHealthyConnected()) return;
      void this.requestNegotiation(peerId, failedSession?.negotiation.connectionId);
    }, retryDelayMs);
    this.recoveryTimers.set(peerId, timer);
  }

  /**
   * 更新本地发送媒体流；轨道变化不重建健康连接。
   * @param stream 本地媒体流。
   * @returns 无返回值。
   */
  update(stream: MediaStream | null): void {
    this.localStream = stream;
    if (!stream) return;
    for (const session of this.sessionsByPeerId.values()) session.update(stream);
  }

  /**
   * 发布不可变的远端媒体流快照。
   * @param peerId 远端成员。
   * @param stream 最新远端流，null 表示移除。
   * @returns 无返回值。
   */
  private updateRemoteStream(peerId: string, stream: MediaStream | null): void {
    if (stream) this.remoteStreams[peerId] = stream;
    else delete this.remoteStreams[peerId];
    this.options.onStreams({ ...this.remoteStreams });
  }

  /**
   * 停止指定成员的重试定时器。
   * @param peerId 需要停止重试的成员。
   * @returns 无返回值。
   */
  private clearRecoveryTimer(peerId: string): void {
    clearTimeout(this.recoveryTimers.get(peerId));
    this.recoveryTimers.delete(peerId);
  }

  /**
   * 移除已离会成员并释放其媒体、重试、缓存及独立 RTT 原子。
   * @param peerId 已离开的成员。
   * @returns 无返回值。
   */
  remove(peerId: string): void {
    this.negotiationRequests.delete(peerId);
    this.memberIds.delete(peerId);
    this.failedPeerIds.delete(peerId);
    this.sessionsByPeerId.get(peerId)?.dispose();
    this.sessionsByPeerId.delete(peerId);
    this.clearRecoveryTimer(peerId);
    this.recoveryAttempts.delete(peerId);
    this.pendingNegotiations.delete(peerId);
    this.pendingSignals = this.pendingSignals.filter(
      (signal) => signal.senderId !== peerId,
    );
    this.options.telemetry.removePeer(peerId);
    this.updateRemoteStream(peerId, null);
    this.syncStatsScheduler();
    if (this.isDocumentVisible() && this.hasConnectedPeers()) {
      void this.sampleAllConnectedPeers();
    }
  }

  /**
   * 身份改变、离会或断线重置时释放所有连接、定时器和监听器，并清空对应 RTT 原子。
   * @returns 无返回值。
   */
  reset(): void {
    this.lifecycleVersion++;
    this.isReady = false;
    if (this.statsTimer) {
      clearInterval(this.statsTimer);
      this.statsTimer = undefined;
    }
    this.removeVisibilityListener();
    const trackedPeers = [...this.memberIds, ...this.sessionsByPeerId.keys()];
    for (const peerId of [...this.memberIds]) {
      this.memberIds.delete(peerId);
      this.failedPeerIds.delete(peerId);
      this.sessionsByPeerId.get(peerId)?.dispose();
      this.sessionsByPeerId.delete(peerId);
      this.clearRecoveryTimer(peerId);
      this.recoveryAttempts.delete(peerId);
    }
    for (const session of this.sessionsByPeerId.values()) session.dispose();
    this.sessionsByPeerId.clear();
    this.remoteStreams = {};
    this.options.onStreams({});
    this.options.telemetry.resetAll(trackedPeers);
    this.pendingNegotiations.clear();
    this.pendingSignals = [];
    this.negotiationRequests.clear();
    this.localStream = null;
  }
}
