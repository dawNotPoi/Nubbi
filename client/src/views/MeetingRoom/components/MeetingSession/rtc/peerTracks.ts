import type Peer from "simple-peer";

const sentTracks = new WeakMap<Peer.Instance, Map<string, MediaStreamTrack>>();

/**
 * 记录构造连接时已随流发送的音视频轨道，供后续增量替换比对。
 * @param peer 新建的 WebRTC 连接实例。
 * @param stream 构造连接时已发送的本地媒体流。
 * @returns 无返回值。
 */
export function rememberPeerTracks(
  peer: Peer.Instance,
  stream: MediaStream | null,
): void {
  sentTracks.set(
    peer,
    new Map(stream?.getTracks().map((track) => [track.kind, track]) ?? []),
  );
}

/**
 * 按轨道种类增量增删或替换媒体轨道，支持首次开麦、切换设备与共享切换。
 * @param peer 已有 WebRTC 连接实例。
 * @param stream 身份保持稳定的本地媒体流。
 * @returns 无返回值。
 */
export function syncPeerTracks(peer: Peer.Instance, stream: MediaStream): void {
  const previous = sentTracks.get(peer) ?? new Map<string, MediaStreamTrack>();
  const next = new Map(stream.getTracks().map((track) => [track.kind, track]));
  for (const kind of ["audio", "video"]) {
    const oldTrack = previous.get(kind);
    const newTrack = next.get(kind);
    if (oldTrack === newTrack) continue;
    if (oldTrack && newTrack) peer.replaceTrack(oldTrack, newTrack, stream);
    else if (oldTrack) peer.removeTrack(oldTrack, stream);
    else if (newTrack) peer.addTrack(newTrack, stream);
  }
  sentTracks.set(peer, next);
}
