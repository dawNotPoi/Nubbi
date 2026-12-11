import { Button } from "@/components/ui/button";
import { ArrowDown, X } from "lucide-react";
import type { ComponentProps, ReactElement } from "react";
import { useCommentScroll } from "./useCommentScroll";
import type { MeetingComment } from "../../../../types";
import { CommentFeedback } from "../../CommentFeedback";
import { CommentComposer } from "./CommentComposer";
import { CommentList } from "./CommentList";

type CommentPanelProps = ComponentProps<typeof CommentComposer> & {
  currentUserId: string;
  comments: MeetingComment[];
  onClose?: () => void;
};

/**
 * 聚合并导出聊天面板组件：组合消息列表、回底提醒、发送核对与编辑器。
 * @param props 聊天记录、发送者信息、编辑器状态及手机端关闭操作。
 * @returns 可嵌入协作栏或作为独立手机浮层的聊天面板。
 */
export default function CommentPanel({
  currentUserId,
  comments,
  onClose,
  ...composer
}: CommentPanelProps): ReactElement {
  const { scrollRef, onScroll, unreadCount, showLatest } =
    useCommentScroll(comments);
  return (
    <section
      className={
        onClose
          ? "meeting-room__chat meeting-room__mobile-panel"
          : "meeting-room__chat"
      }
      aria-label="会议聊天"
    >
      {onClose && (
        <header className="meeting-room__mobile-panel-header">
          <h2>聊天</h2>
          <Button
            variant="ghost"
            size="icon"
            pressable
            aria-label="关闭聊天"
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </Button>
        </header>
      )}
      <div className="meeting-room__chat-history">
        <div
          className="meeting-room__chat-scroll"
          ref={scrollRef}
          onScroll={onScroll}
          tabIndex={0}
          role="region"
          aria-label="会议聊天记录"
        >
          <CommentList comments={comments} currentUserId={currentUserId} />
        </div>
        <div className="meeting-room__latest-message" role="status">
          {unreadCount > 0 && (
            <Button
              variant="primary-outline"
              size="xs"
              pressable
              onClick={showLatest}
            >
              {unreadCount} 条新消息
              <ArrowDown aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
      <CommentFeedback chat={composer.chat} />
      <CommentComposer {...composer} />
    </section>
  );
}
