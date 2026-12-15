import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import { SendHorizontal } from "lucide-react";
import { useId, type ReactElement } from "react";
import { useCommentComposer } from "./useCommentComposer";
import {
  MAX_COMMENT_LENGTH,
  type MeetingChat,
} from "../../hooks/useMeetingChat";
import type { VideoRoomUser } from "../../../../types";

type CommentComposerProps = {
  currentUserName: string;
  currentUserAvatar: string;
  roomUsers: VideoRoomUser[];
  chat: MeetingChat;
};

/**
 * 保留会议草稿、提及选择与键盘发送，输入期间可接收发送状态。
 * @param props 本地身份、可提及的远端成员和共享聊天状态。
 * @returns 带提及候选和发送按钮的多行编辑器。
 */
export function CommentComposer({
  currentUserName,
  currentUserAvatar,
  roomUsers,
  chat,
}: CommentComposerProps): ReactElement {
  const {
    draft,
    sending,
    showMentionSuggestions,
    mentionSuggestions,
    activeMentionIndex,
    textareaRef,
    applyMention,
    updateDraft,
    updateCursor,
    handleKeyDown,
    send,
  } = useCommentComposer({
    currentUserName,
    currentUserAvatar,
    roomUsers,
    chat,
  });
  const mentionsId = useId();
  const helpId = useId();
  const length = draft.trim().length;

  return (
    <div className="meeting-room__composer">
      <div className="meeting-room__editor">
        {showMentionSuggestions && (
          <ul
            id={mentionsId}
            role="listbox"
            aria-label="选择要提及的成员"
            className="meeting-room__mentions"
          >
            {mentionSuggestions.map((user, index) => (
              <li key={user.peerId} role="presentation">
                <Button
                  role="option"
                  variant="ghost"
                  id={`${mentionsId}-${index}`}
                  tabIndex={-1}
                  aria-selected={index === activeMentionIndex}
                  className="meeting-room__mention-option"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => applyMention(user)}
                >
                  <Image src={user.image || ""} alt="" />
                  <span className="meeting-room__participant-name">
                    {user.name}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="meeting-room__composer-card">
          <textarea
            ref={textareaRef}
            value={draft}
            rows={2}
            aria-label="会议聊天消息"
            aria-describedby={helpId}
            aria-controls={showMentionSuggestions ? mentionsId : undefined}
            aria-activedescendant={
              showMentionSuggestions
                ? `${mentionsId}-${activeMentionIndex}`
                : undefined
            }
            placeholder="输入消息，@ 提及成员"
            onChange={(event) =>
              updateDraft(event.target.value, event.target.selectionStart)
            }
            onSelect={(event) =>
              updateCursor(event.currentTarget.selectionStart)
            }
            onKeyDown={handleKeyDown}
          />
          <div className="meeting-room__composer-actions">
            <span id={helpId} className="meeting-room__composer-hint">
              <span className="meeting-room__composer-shortcuts">
                Enter 发送 · Shift+Enter 换行
              </span>
              <span data-over-limit={length > MAX_COMMENT_LENGTH}>
                {length}/{MAX_COMMENT_LENGTH}
              </span>
            </span>
            <Button
              variant="primary"
              size="xs"
              pressable
              className="meeting-room__send"
              loading={sending}
              disabled={!length || chat.needsResendConfirmation}
              onClick={() => void send()}
            >
              {!sending && <SendHorizontal aria-hidden="true" />}
              {sending ? "发送中" : "发送"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
