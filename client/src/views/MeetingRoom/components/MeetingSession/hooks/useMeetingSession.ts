import { toast as message } from "@/components/ui/toast";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { LocalMedia } from "../../../hooks/useLocalMedia";
import type { MeetingConnectionStatus } from "../model/connectionStatus";
import { getJoinErrorMessage } from "../model/joinError";
import useP2PConnection from "./useP2PConnection";

type SessionOptions = {
  roomId: string;
  meetingAccessToken: string;
  media: LocalMedia;
  onAccessRejected: () => void;
};

/** 网络能力、可见入会状态及关闭页面拦截放行控制。 */
export type MeetingSessionResult = ReturnType<typeof useP2PConnection> & {
  status: MeetingConnectionStatus;
  connectionError: string;
  retryJoin: () => void;
  allowUnload: () => void;
};

/**
 * 协调信令连接、主动入会、媒体轨道同步、关闭页面防误操作确认与离会清理；准备页不调用此 Hook。
 * @param options 已校验的房间信息、本地媒体与凭证失效回调。
 * @returns 会议会话状态、底层连接能力、手动重连与卸载放行控制。
 */
export function useMeetingSession({
  roomId,
  meetingAccessToken,
  media,
  onAccessRejected,
}: SessionOptions): MeetingSessionResult {
  const navigate = useNavigate();
  const session = useP2PConnection();
  const {
    updateLocalStream,
    joinRoom,
    leaveRoom,
    meetingEndedAt,
    meetingEndReason,
    sessionReplacedAt,
    reconnectEpoch,
    syncRoomUser,
    transportConnected,
    reconnect,
  } = session;
  const [status, setStatus] = useState<MeetingConnectionStatus>("connecting");
  const [connectionError, setConnectionError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const hasJoined = useRef(false);
  const allowUnloadRef = useRef(false);
  const currentMedia = useRef(media);

  useEffect(() => {
    currentMedia.current = media;
  }, [media]);

  /** 主动退出或被动结束时放行页面卸载，避免再弹浏览器关闭确认框。 */
  const allowUnload = useCallback((): void => {
    allowUnloadRef.current = true;
  }, []);

  const retryJoin = useCallback((): void => {
    reconnect();
    setAttempt((value) => value + 1);
  }, [reconnect]);

  useEffect(() => {
    if (sessionReplacedAt || meetingEndedAt) return;
    if (!transportConnected) {
      setStatus(hasJoined.current ? "reconnecting" : "connecting");
      const timer = window.setTimeout(() => {
        setStatus("failed");
        setConnectionError("信令连接超时，请检查网络后重试。");
      }, 10_000);
      return () => window.clearTimeout(timer);
    }
    let cancelled = false;
    setStatus(hasJoined.current ? "reconnecting" : "connecting");
    setConnectionError("");
    const localMedia = currentMedia.current;
    updateLocalStream(localMedia.stream);
    void joinRoom(roomId, meetingAccessToken, {
      isVideoEnabled: localMedia.video.open || localMedia.sharing,
      isAudioEnabled: localMedia.audio.open,
      isScreenSharing: localMedia.sharing,
    }).then((response) => {
      if (cancelled) return;
      if (response.ok) {
        hasJoined.current = true;
        setStatus("joined");
        return;
      }
      const reason = getJoinErrorMessage(response.reason);
      setStatus("failed");
      setConnectionError(reason);
      if (
        ["INVALID_ACCESS", "MEETING_ENDED", "MEETING_NOT_FOUND"].includes(response.reason || "")
      ) {
        allowUnloadRef.current = true;
        currentMedia.current.release();
        message.error(reason);
        onAccessRejected();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    attempt,
    updateLocalStream,
    joinRoom,
    meetingAccessToken,
    meetingEndedAt,
    onAccessRejected,
    reconnectEpoch,
    roomId,
    sessionReplacedAt,
    transportConnected,
  ]);

  // 会中挂载关闭/刷新防误操作确认；用户确认关闭后在 pagehide 中立即离会并释放设备。
  useEffect(() => {
    allowUnloadRef.current = false;
    /**
     * 尚未明确离会时请求浏览器提醒，正常离会后允许直接退出。
     * @param event 浏览器即将卸载页面的事件。
     * @returns 无返回值。
     */
    const handleBeforeUnload = (event: BeforeUnloadEvent): void => {
      if (allowUnloadRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    /**
     * 页面隐藏退出时释放媒体资源，并尽量完成离会通知。
     * @returns 无返回值。
     */
    const handlePageHide = (): void => {
      currentMedia.current.release();
      leaveRoom(roomId, { keepalive: true });
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("pagehide", handlePageHide);
      leaveRoom(roomId, { disconnect: false });
    };
  }, [leaveRoom, roomId]);

  useEffect(() => {
    if (status !== "joined") return;
    updateLocalStream(media.stream);
    syncRoomUser(roomId, {
      isVideoEnabled: media.video.open || media.sharing,
      isAudioEnabled: media.audio.open,
      isScreenSharing: media.sharing,
    });
  }, [
    updateLocalStream,
    media.audio.open,
    media.video.open,
    media.sharing,
    media.stream,
    media.revision,
    roomId,
    status,
    syncRoomUser,
  ]);

  useEffect(() => {
    if (!meetingEndedAt) return;
    allowUnloadRef.current = true;
    currentMedia.current.release();
    message.info(meetingEndReason === "deleted" ? "会议已被主持人删除" : "会议已结束");
    navigate("/meetings", { replace: true });
  }, [meetingEndedAt, meetingEndReason, navigate]);

  useEffect(() => {
    if (!sessionReplacedAt) return;
    allowUnloadRef.current = true;
    currentMedia.current.release();
    message.warning("你已在其他页面或设备加入该会议");
    navigate("/meetings", { replace: true });
  }, [navigate, sessionReplacedAt]);

  return { ...session, status, connectionError, retryJoin, allowUnload };
}
