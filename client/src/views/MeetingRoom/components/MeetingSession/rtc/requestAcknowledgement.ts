import type { Socket } from "socket.io-client";

/** 超时不保证服务器未执行，不能自动重试写操作。 */
export type Acknowledgement<T> =
  | { ok: true; value: T }
  | { ok: false; reason: "DISCONNECTED" | "TIMEOUT" };

/**
 * 发送带原生确认超时和断线保护的 Socket.IO 请求，不重放已超时的写操作。
 * @param socket 当前 Socket 连接实例。
 * @param event 事件名称。
 * @param payload 请求载荷。
 * @param timeoutMs 等待确认的超时毫秒数，默认 10 秒。
 * @returns 确认结果或断线/超时失败原因。
 */
export function requestAcknowledgement<T>(
  socket: Socket | null,
  event: string,
  payload: object,
  timeoutMs = 10_000,
): Promise<Acknowledgement<T>> {
  if (!socket?.connected) {
    return Promise.resolve({ ok: false, reason: "DISCONNECTED" });
  }
  return new Promise((resolve) => {
    let settled = false;
    /**
     * 仅结算一次请求，收到结果后清理超时和断开监听。
     * @param result 当前请求的最终结果。
     * @returns 无返回值。
     */
    const finish = (result: Acknowledgement<T>): void => {
      if (settled) return;
      settled = true;
      socket.off("disconnect", disconnected);
      resolve(result);
    };
    /**
     * 连接断开时结束对当前回执的等待。
     * @returns 无返回值。
     */
    const disconnected = (): void => finish({ ok: false, reason: "DISCONNECTED" });
    socket.on("disconnect", disconnected);
    // 在线检查和发送之间无异步间隔；不设置 retries，不把已超时的写操作自动重放。
    // 原生超时同时释放 Socket.IO 内部 ack，避免仅清理业务计时器造成回调泄漏。
    socket.timeout(timeoutMs).emit(event, payload, (error: Error | null, value: T) => {
      finish(
        error
          ? {
              ok: false,
              reason: socket.connected ? "TIMEOUT" : "DISCONNECTED",
            }
          : { ok: true, value },
      );
    });
  });
}
