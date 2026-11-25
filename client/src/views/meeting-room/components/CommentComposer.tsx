import Image from "@/components/ui/image";
import { SendHorizontal } from "lucide-react";
import type { ReactElement } from "react";
import {
  getCommentAudienceLabel,
  getCommentPlaceholder,
} from "../helpers/comment-panel";
import { useCommentComposer } from "../hooks/use-comment-composer";
import type { VideoRoomUser } from "../types";
import type { MeetingChat } from "../hooks/use-meeting-chat";

type CommentComposerProps = {
  currentUserName: string;
  currentUserAvatar: string;
  roomUsers: VideoRoomUser[];
  chat: MeetingChat;
};

export default function CommentComposer({
  currentUserName,
  currentUserAvatar,
  roomUsers,
  chat,
}: CommentComposerProps): ReactElement {
  const {
    showMentionSuggestions,
    mentionSuggestions,
    activeMentionIndex,
    applyMention,
    textareaRef,
    draft,
    updateDraft,
    updateCursor,
    handleKeyDown,
    sending,
    send,
  } = useCommentComposer({
    currentUserName,
    currentUserAvatar,
    roomUsers,
    chat,
  });
  const audienceLabel = getCommentAudienceLabel(roomUsers.length);
  const placeholder = getCommentPlaceholder(roomUsers);

  return (
    <footer className="border-t border-border-row bg-bg-panel px-4 py-3 sm:px-5 sm:py-4">
      <div className="mb-2 text-xs font-medium text-text-muted">
        {audienceLabel}
      </div>
      <div className="relative rounded-control border border-border-toolbar bg-white p-3 shadow-sm transition-shadow focus-within:shadow-md">
        {showMentionSuggestions && (
          <div className="absolute bottom-[calc(100%+12px)] left-0 right-0 z-10 overflow-hidden rounded-panel border border-border-row bg-white shadow-xl">
            <div className="border-b border-bg-selected px-3 py-2 text-xs text-text-muted">
              选择要提及的成员
            </div>
            <ul className="max-h-52 overflow-y-auto py-1">
              {mentionSuggestions.map((user, index) => {
                const active = index === activeMentionIndex;
                return (
                  <li
                    key={`${user.userId}-${user.peerId}`}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      applyMention(user);
                    }}
                    className={`row-feedback mx-2 flex cursor-pointer items-center gap-3 rounded-compact px-3 py-2 transition ${active ? "bg-control-focus" : ""}`}
                  >
                    <Image
                      src={user.image || ""}
                      alt={user.name}
                      className="size-8 rounded-full border border-border-row object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-text-primary">
                        {user.name}
                      </div>
                      <div className="truncate text-xs text-text-subtle">
                        @{user.name}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <textarea
          aria-label="会议聊天消息"
          ref={textareaRef}
          value={draft}
          onChange={(event) =>
            updateDraft(
              event.target.value,
              event.target.selectionStart,
            )
          }
          onClick={(event) =>
            updateCursor(event.currentTarget.selectionStart)
          }
          onKeyUp={(event) =>
            updateCursor(event.currentTarget.selectionStart)
          }
          onKeyDown={handleKeyDown}
          rows={3}
          placeholder={placeholder}
          className="w-full resize-none border-none bg-transparent text-sm leading-6 text-text-primary outline-none placeholder:text-text-subtle"
        />
        <div className="mt-3 flex items-center justify-between">
          <div className="text-xs text-text-subtle">
            Enter 发送，Shift + Enter 换行
          </div>
          <button
            type="button"
            disabled={sending || !draft.trim() || chat.needsResendConfirmation}
            onClick={() => void send()}
            className="inline-flex items-center gap-2 rounded-control bg-text-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:bg-text-subtle"
          >
            <SendHorizontal className="text-sm" />
            {sending ? "发送中" : chat.needsResendConfirmation ? "请核对记录" : "发送"}
          </button>
        </div>
      </div>
    </footer>
  );
}
