import { MessageSquareText } from "lucide-react";
import type { ReactElement } from "react";
import { formatCommentTime } from "./commentMention";
import type { MeetingComment } from "../../../../types";

type CommentListProps = {
  comments: MeetingComment[];
  currentUserId: string;
};

const MENTION_PATTERN = /@([^\s@]+)/g;

/**
 * 解析并高亮消息中的 `@提及` 片段，保留纯文本语义。
 * @param content 服务端返回的消息正文。
 * @returns 拆分为普通文本与提及高亮的节点序列。
 */
function renderCommentContent(content: string): ReactElement[] {
  return content.split(MENTION_PATTERN).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="meeting-room__mention">
        @{part}
      </span>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

/**
 * 按现有消息顺序呈现聊天，区分自己和其他成员的气泡。
 * @param props 聊天记录和当前用户身份。
 * @returns 聊天气泡或垂直居中的空记录提示。
 */
export function CommentList({
  comments,
  currentUserId,
}: CommentListProps): ReactElement {
  if (!comments.length) {
    return (
      <div className="meeting-room__chat-empty">
        <MessageSquareText size={28} aria-hidden="true" />
        <p className="meeting-room__chat-empty-title">暂无聊天消息</p>
        <p className="meeting-room__chat-empty-hint">
          输入消息，或用 @ 提及参会成员
        </p>
      </div>
    );
  }

  return (
    <ol className="meeting-room__message-list">
      {comments.map((comment) => {
        const isSelf = comment.userId === currentUserId;
        return (
          <li
            key={comment._id}
            className="meeting-room__message"
            data-self={isSelf}
          >
            <div className="meeting-room__message-meta">
              <span
                className="meeting-room__participant-name"
                title={comment.name}
              >
                {isSelf ? "我" : comment.name}
              </span>
              <time dateTime={comment.createdAt}>
                {formatCommentTime(comment.createdAt)}
              </time>
            </div>
            <div className="meeting-room__bubble">
              {renderCommentContent(comment.content)}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
