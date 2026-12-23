import { Button } from "@/components/ui/button";
import { ArrowDown } from "lucide-react";
import type { ComponentProps, ReactElement } from "react";
import { useCommentScroll } from "./useCommentScroll";
import type { MeetingComment } from "@shared/contracts/meeting";
import { CommentFeedback } from "../../CommentFeedback";
import { CommentComposer } from "./CommentComposer";
import { CommentList } from "./CommentList";

type CommentPanelProps = ComponentProps<typeof CommentComposer> & {
  currentUserId: string;
  comments: MeetingComment[];
};

/**
 * 聚合并导出聊天面板组件：组合消息列表、回底提醒、发送核对与编辑器。
 * @param props 聊天记录、发送者信息和编辑器状态。
 * @returns 桌面协作栏与手机 Sheet 复用的聊天内容。
 */
export default function CommentPanel({
  currentUserId,
  comments,
  ...composer
}: CommentPanelProps): ReactElement {
  const { scrollRef, onScroll, unreadCount, showLatest } = useCommentScroll(comments);
  return (
    <section className="meeting-room__chat" aria-label="会议聊天">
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
            <Button variant="primary-outline" size="xs" pressable onClick={showLatest}>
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
