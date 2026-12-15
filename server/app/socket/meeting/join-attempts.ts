import type { MeetingMemberIdentity } from "@/services/meeting/room-events";
import type { Socket } from "socket.io";

/** 与客户端等待入会确认的时间一致，超时请求不得再替换席位。 */
const JOIN_TIMEOUT_MS = 10_000;

/** 校验中的入会请求。只保存身份和期限，不把凭证留在房间索引中。 */
export type PendingJoin = {
  identity: MeetingMemberIdentity;
  pageKey: string;
  deadline: number;
};

/** 每个连接只记最近一次请求，取消后仍能拒绝重复提交，随连接对象一同回收。 */
const latestBySocket = new WeakMap<Socket, PendingJoin>();
/** 这里只存未完成的请求，跨连接重试时由新代次替换。 */
const pendingByPage = new Map<string, PendingJoin>();

/**
 * 核对具体的一次入会，避免旧连接的关页请求误删已恢复的成员。
 * @param current 待核对的在途请求或在线席位。
 * @param target 发送本次操作的身份。
 * @returns 账号、房间、页面、连接和入会代次是否均匹配。
 */
export function matchesMeetingAttempt(
  current: MeetingMemberIdentity | undefined,
  target: MeetingMemberIdentity,
): boolean {
  return Boolean(
    current &&
      current.peerId === target.peerId &&
      current.userId === target.userId &&
      current.roomId === target.roomId &&
      current.clientSessionId === target.clientSessionId &&
      current.attemptId === target.attemptId,
  );
}

/**
 * 移除仍指向该请求的索引，旧请求结束时不能清理后来者。
 * @param pending 完成、被替代或已取消的入会请求。
 * @returns 无返回值。
 */
export function finishPendingJoin(pending: PendingJoin): void {
  if (pendingByPage.get(pending.pageKey) === pending) {
    pendingByPage.delete(pending.pageKey);
  }
}

/**
 * 在首次异步校验之前登记请求，同一页面的新尝试使此前的在途请求失效。
 * @param socket 收到请求的会议连接。
 * @param identity 服务端补全账号及连接身份后的入会标识。
 * @returns 本次在途请求，重复或倒序请求返回空值。
 */
export function beginPendingJoin(
  socket: Socket,
  identity: MeetingMemberIdentity,
): PendingJoin | null {
  const pageKey = JSON.stringify([
    identity.roomId,
    identity.userId,
    identity.clientSessionId,
  ]);
  const previous = pendingByPage.get(pageKey);
  if (previous && previous.identity.attemptId >= identity.attemptId) return null;

  const onSocket = latestBySocket.get(socket);
  if (onSocket?.pageKey === pageKey && onSocket.identity.attemptId >= identity.attemptId) {
    return null;
  }
  if (onSocket) finishPendingJoin(onSocket);

  const pending = { identity, pageKey, deadline: performance.now() + JOIN_TIMEOUT_MS };
  latestBySocket.set(socket, pending);
  pendingByPage.set(pageKey, pending);
  return pending;
}

/**
 * 断线取消该连接的在途请求，显式离会则必须精确命中指定代次。
 * @param socket 已断开或要求离会的连接。
 * @param target 显式离会的完整身份。
 * @returns 无返回值。
 */
export function cancelPendingJoin(
  socket: Socket,
  target?: MeetingMemberIdentity,
): void {
  const pending = latestBySocket.get(socket);
  if (!pending || (target && !matchesMeetingAttempt(pending.identity, target))) {
    return;
  }
  finishPendingJoin(pending);
}

/**
 * 异步操作返回后复核请求归属和期限，避免定时器排队导致超时入会。
 * @param pending 发起异步操作的请求。
 * @returns 不能继续入会的原因，仍有效时返回空值。
 */
export function getPendingJoinFailure(
  pending: PendingJoin,
): "JOIN_CANCELLED" | "JOIN_TIMEOUT" | null {
  if (pendingByPage.get(pending.pageKey) !== pending) return "JOIN_CANCELLED";
  return performance.now() >= pending.deadline ? "JOIN_TIMEOUT" : null;
}
