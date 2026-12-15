import { Button } from "@/components/ui/button";
import type { ReactElement } from "react";
import type { MeetingChat } from "./hooks/useMeetingChat";

type CommentFeedbackProps = {
  chat: MeetingChat;
  onOpenChat?: () => void;
};

/**
 * 反馈随会话保留，用户可以在聊天记录中核对后确认重发。
 * @param props 草稿发送状态，以及聊天关闭时的记录入口。
 * @returns 发送提示、结果未确认提示或辅助技术可读的发送成功反馈。
 */
export function CommentFeedback({
  chat,
  onOpenChat,
}: CommentFeedbackProps): ReactElement | null {
  const { feedback, sending, needsResendConfirmation, confirmResend } = chat;
  if (!sending && !feedback) return null;
  if (!sending && feedback?.status === "sent") {
    return (
      <span className="sr-only" role="status">
        {feedback.message}
      </span>
    );
  }

  return (
    <div className="meeting-room__chat-feedback" data-warning={!sending}>
      <span role="status">
        {sending ? "正在发送消息，可以继续编辑草稿。" : feedback?.message}
      </span>
      {!sending && feedback?.status === "uncertain" && onOpenChat && (
        <Button variant="outline" size="xs" pressable onClick={onOpenChat}>
          查看聊天记录
        </Button>
      )}
      {!sending && needsResendConfirmation && !onOpenChat && (
        <Button
          variant="outline"
          size="xs"
          pressable
          onClick={() => void confirmResend()}
        >
          已核对记录，重发
        </Button>
      )}
    </div>
  );
}
