import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Popover } from "@/components/ui/popover";
import { Signal } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import type { PeerConnectionStatus } from "../hooks/p2p/connection-types";
import type { MeetingConnectionStatus } from "../hooks/use-meeting-session";
import type { MediaSnapshot } from "../media/media-state";

type PeerDiagnostic = {
  id: string;
  name: string;
  status?: PeerConnectionStatus;
};

/** 诊断只消费连接快照与重试操作，不接触信令实现。 */
export type ConnectionDiagnostics = {
  status: MeetingConnectionStatus;
  peers: PeerDiagnostic[];
  iceWarning: string;
  onRetryPeer: (peerId: string) => void;
};

type ConnectionAlertBannerProps = {
  connection: ConnectionDiagnostics;
  error: string;
  mediaErrors: MediaSnapshot["errors"];
  onRetryConnection: () => void;
};

const PEER_STATUS_LABELS: Record<PeerConnectionStatus["state"], string> = {
  connected: "连接正常",
  connecting: "连接中",
  recovering: "重连中",
  failed: "连接失败",
};

/** @param peer 逐人连接状态。@returns 是否正在恢复或需要手动重试。 */
function isAffectedPeer(peer: PeerDiagnostic): boolean {
  return peer.status?.state === "failed" || peer.status?.state === "recovering";
}

/** @param connection 会议信令和逐人媒体状态。@returns 顶栏显示的状态与语义色。 */
function getConnectionIndicator({ status, peers }: ConnectionDiagnostics): { label: string; tone: string } {
  if (status === "failed" || (status === "joined" && peers.some((peer) => peer.status?.state === "failed"))) {
    return { label: "连接异常", tone: "warning" };
  }
  if (status === "reconnecting" || peers.some((peer) => peer.status?.state === "recovering")) {
    return { label: "重连中…", tone: "warning" };
  }
  if (status === "connecting" || peers.some((peer) => peer.status?.state !== "connected")) {
    return { label: "连接中…", tone: "connecting" };
  }
  return { label: "连接良好", tone: "good" };
}

/** @param props 连接成员及其独立重试操作。@returns 失败成员的重试按钮。 */
function PeerRetryButton({ peer, onRetry }: { peer: PeerDiagnostic; onRetry: ConnectionDiagnostics["onRetryPeer"] }): ReactElement {
  return (
    <Button variant="outline" size="xs" pressable aria-label={`重试与 ${peer.name} 的连接`}
      onClick={() => onRetry(peer.id)}>
      重试
    </Button>
  );
}

/**
 * 用顶栏状态按钮收拢逐人诊断，连接细节在打开浮层后展示。
 * @param connection 会议信令状态、逐人媒体状态与 ICE 提示。
 * @returns 含单人重试入口的连接状态浮层。
 */
export function ConnectionStatusPopover(connection: ConnectionDiagnostics): ReactElement {
  const { status, peers, iceWarning, onRetryPeer } = connection;
  const { label, tone } = getConnectionIndicator(connection);

  return (
    <Popover ariaLabel="会议连接详情" className="meeting-room__diagnostics"
      trigger={
        <Button variant="ghost" size="xs" pressable className="meeting-room__signal"
          data-tone={tone} aria-label={`会议连接详情：${label}`}>
          <Signal aria-hidden="true" />
          <span className="meeting-room__signal-label">{label}</span>
        </Button>
      }>
      <div className="meeting-room__diagnostics-head">
        <h2>会议连接详情</h2>
        <span className="meeting-room__diagnostics-pill" data-tone={tone}>{label}</span>
      </div>
      {iceWarning && <p className="meeting-room__ice-warning">{iceWarning}</p>}
      {!peers.length && <p className="meeting-room__diagnostics-summary">暂无远端成员连接</p>}
      <ul className="meeting-room__diagnostics-list">
        {peers.map((peer) => {
          const peerStatus = peer.status;
          return (
            <li key={peer.id} className="meeting-room__diagnostics-peer">
              <div className="meeting-room__peer-heading">
                <strong className="meeting-room__participant-name" title={peer.name}>{peer.name}</strong>
                <span data-warning={isAffectedPeer(peer)}>
                  {peerStatus ? PEER_STATUS_LABELS[peerStatus.state] : "等待媒体协商"}
                </span>
              </div>
              {peerStatus?.reason && <p>{peerStatus.reason}</p>}
              {peerStatus && (
                <div className="meeting-room__peer-stats">
                  {(peerStatus.elapsedMs / 1000).toFixed(1)} 秒 · 重试 {peerStatus.attempts} 次
                  {peerStatus.route && (peerStatus.route === "relay" ? " · 中继" : " · 直连")}
                </div>
              )}
              {status === "joined" && peerStatus?.state === "failed" && <PeerRetryButton peer={peer} onRetry={onRetryPeer} />}
            </li>
          );
        })}
      </ul>
    </Popover>
  );
}

/**
 * 将需要处理的连接与设备异常放在顶栏下，正常状态不占用舞台空间。
 * @param props 连接快照、设备错误以及重连操作。
 * @returns 可手动重连的警示区域，或在通话正常时返回空节点。
 */
export function ConnectionAlertBanner({ connection, error, mediaErrors, onRetryConnection }: ConnectionAlertBannerProps): ReactElement | null {
  const { status, peers, onRetryPeer } = connection;
  const affectedPeers = peers.filter(isAffectedPeer);
  const deviceErrors = Object.entries(mediaErrors).filter(([, message]) => Boolean(message));
  const roomNeedsRetry = status === "failed" || status === "reconnecting";
  if (!roomNeedsRetry && !affectedPeers.length && !deviceErrors.length) return null;

  let roomAlert: ReactNode;
  if (roomNeedsRetry) {
    roomAlert = (
      <Alert tone="warning" className="meeting-room__alert"
        title={status === "reconnecting" ? "会议连接已断开，正在重新加入…" : error || "会议连接失败"}
        action={<Button variant="outline" size="xs" pressable onClick={onRetryConnection}>重新连接</Button>} />
    );
  }

  return (
    <section className="meeting-room__alerts" aria-label="会议异常提示">
      {roomAlert}
      {affectedPeers.map((peer) => {
        const failed = peer.status?.state === "failed";
        return (
          <Alert key={peer.id} tone="warning" className="meeting-room__alert"
            title={failed ? `与 ${peer.name} 的音视频连接失败。` : `正在恢复与 ${peer.name} 的音视频连接…`}
            action={failed && status === "joined" ? <PeerRetryButton peer={peer} onRetry={onRetryPeer} /> : undefined} />
        );
      })}
      {deviceErrors.map(([kind, message]) => (
        <Alert key={kind} tone="warning" className="meeting-room__alert" title={message} />
      ))}
    </section>
  );
}
