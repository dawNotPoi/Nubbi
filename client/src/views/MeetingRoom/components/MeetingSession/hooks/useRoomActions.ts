import { toast as message } from "@/components/ui/toast";
import { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { LocalMedia } from "../../../hooks/useLocalMedia";
import type { MeetingSessionResult } from "./useMeetingSession";
import type { CommentSendOutcome } from "../../../types";

/** 会议内离会、主持人结束会议与发送评论操作集合。 */
type RoomActions = {
  exitOpen: boolean;
  ending: boolean;
  openExit: () => void;
  closeExit: () => void;
  leave: () => void;
  end: () => Promise<void>;
  sendComment: (content: string) => Promise<CommentSendOutcome>;
};

type Options = {
  roomId: string;
  media: LocalMedia;
  session: MeetingSessionResult;
  isHost: boolean;
};

/**
 * 封装有明确错误反馈的离会、结束所有人会议与发送聊天操作，不自动重放写请求。
 * @param options 当前房间标识、媒体控制器、会话状态与主持人身份。
 * @returns 退出确认弹窗控制与会议操作回调。
 */
export function useRoomActions({ roomId, media, session, isHost }: Options): RoomActions {
  const navigate = useNavigate();
  const [exitOpen, setExitOpen] = useState(false);
  const [ending, setEnding] = useState(false);
  const endingRef = useRef(false);

  const leave = useCallback((): void => {
    session.allowUnload();
    media.release();
    session.leaveRoom(roomId);
    navigate("/meetings", { replace: true });
  }, [media, navigate, roomId, session]);

  /**
   * 仅允许主持人发起结束会议的请求，并防止重复提交。
   * @returns 请求处理结束后完成。
   */
  const end = async (): Promise<void> => {
    if (!isHost || endingRef.current) return;
    endingRef.current = true;
    setEnding(true);
    try {
      const response = await session.endMeeting(roomId);
      if (response.ok) {
        leave();
        return;
      }
      message.error(
        response.reason === "TIMEOUT"
          ? "结束请求确认超时，会议可能已结束，请检查连接和会议状态。"
          : "无法结束会议，请等待网络恢复后重试。",
      );
    } finally {
      endingRef.current = false;
      setEnding(false);
    }
  };

  /**
   * 检查入会和连接状态后提交评论，保留回执不确定的情况。
   * @param content 当前评论正文。
   * @returns 发送结果及可供界面展示的提示。
   */
  const sendComment = async (content: string): Promise<CommentSendOutcome> => {
    if (session.status !== "joined" || !session.transportConnected) {
      return {
        status: "failed",
        message: "尚未连接会议，消息未发送。草稿已保留，请等待连接恢复。",
      };
    }
    const response = await session.sendMeetingComment(roomId, content);
    if (response.ok) return { status: "sent", message: "消息已发送" };
    if (response.reason === "TIMEOUT" || response.reason === "DISCONNECTED") {
      return {
        status: "uncertain",
        message: "发送结果未确认，消息可能已送达。请先查看聊天记录，再决定是否重发。",
      };
    }
    return {
      status: "failed",
      message: "消息发送失败，草稿已保留。请检查连接和会议状态后重试。",
    };
  };

  return {
    exitOpen,
    ending,
    openExit: () => setExitOpen(true),
    closeExit: () => setExitOpen(false),
    leave,
    end,
    sendComment,
  };
}
