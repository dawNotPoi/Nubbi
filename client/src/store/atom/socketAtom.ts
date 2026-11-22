import { requireSession, isCurrentSession } from "@/lib/auth/auth-navigation";
import { getSocketBaseUrl } from "@/utils/env";
import { atom } from "jotai";
import { Socket, io } from "socket.io-client";
import { ensureAuthCredential } from "@/lib/auth/authorized-fetch";
const url = getSocketBaseUrl();
// socket 实例的 atom

/** Socket 连接状态快照 */
interface SocketState {
  instance: Socket | null;
  connected: boolean;
  ownerId: string | null;
  sessionId: string | null;
}

/** 当前 Socket 实例及连接状态 */
export const socketAtom = atom<SocketState>({
  instance: null,
  connected: false,
  ownerId: null,
  sessionId: null,
});


/**
 * 彻底解绑 Socket 监听器、关闭自动重连并断开实例。
 * @param socket 待销毁的 Socket 实例。
 * @returns 无返回值。
 */
const destroySocket = (socket: Socket): void => {
  socket.removeAllListeners();
  socket.io.reconnection(false);
  socket.disconnect();
  socket.io.removeAllListeners();
};

/**
 * 初始化 Socket 连接的写入 atom。
 * 连接成功后建立 connect/disconnect 监听，返回清理函数用于断开。
 */
export const initSocketAtom = atom(null, (get, set) => {
  const authSession = requireSession();
  const previous = get(socketAtom);
  if (previous.instance) destroySocket(previous.instance);

  const socket = io(url, {
    autoConnect: false,
    withCredentials: true,
    auth: (callback) => {
      void ensureAuthCredential()
        .then((credential) => {
          const valid =
            credential &&
            isCurrentSession(authSession) &&
            credential.authSession.user.id === authSession.user.id &&
            credential.authSession.session.id === authSession.session.id;
          callback(valid ? { token: credential.token } : {});
        })
        .catch(() => callback({}));
    },
    reconnection: true,
    reconnectionAttempts: 5,
  });
  socket.connect();
  socket.on("connect", () => {
    set(socketAtom, (state) => ({ ...state, connected: true }));
  });

  socket.on("disconnect", () => {
    set(socketAtom, (state) => ({ ...state, connected: false }));
  });

  set(socketAtom, {
    instance: socket,
    connected: socket.connected,
    ownerId: authSession.user.id,
    sessionId: authSession.session.id,
  });

  const cleanup = (): void => {
    destroySocket(socket);
    if (get(socketAtom).instance === socket) {
      set(socketAtom, {
        instance: null,
        connected: false,
        ownerId: null,
        sessionId: null,
      });
    }
  };
  window.addEventListener("pagehide", cleanup, { once: true });
  return () => {
    window.removeEventListener("pagehide", cleanup);
    cleanup();
  };
});
