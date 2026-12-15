import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MutableRefObject,
} from "react";
import {
  getMentionMatch,
  getMentionSuggestions,
  getMentionUsers,
  type MentionUser,
} from "./commentMention";
import type { VideoRoomUser } from "../../../../types";
import type { MeetingChat } from "../../hooks/useMeetingChat";

type UseCommentComposerOptions = {
  currentUserName: string;
  currentUserAvatar: string;
  roomUsers: VideoRoomUser[];
  chat: MeetingChat;
};

/** 聊天输入框的草稿、提及候选及键盘操作。 */
export type CommentComposerResult = {
  draft: string;
  sending: boolean;
  textareaRef: MutableRefObject<HTMLTextAreaElement | null>;
  mentionSuggestions: MentionUser[];
  activeMentionIndex: number;
  showMentionSuggestions: boolean;
  updateDraft: (draft: string, cursorIndex: number) => void;
  updateCursor: (cursorIndex: number) => void;
  applyMention: (user: MentionUser) => void;
  handleKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  send: () => Promise<void>;
};

/**
 * 管理聊天输入光标与提及候选，发送和草稿由当前房间统一持有。
 * @param options 本地身份、参会成员及共享聊天状态。
 * @returns 输入框绑定、候选状态与发送动作。
 */
export const useCommentComposer = ({
  currentUserName,
  currentUserAvatar,
  roomUsers,
  chat,
}: UseCommentComposerOptions): CommentComposerResult => {
  const { draft, sending, send, updateDraft: setSharedDraft } = chat;
  const [cursorIndex, setCursorIndex] = useState(0);
  const [selectedMentionIndex, setActiveMentionIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const mentionUsers = useMemo(
    () =>
      getMentionUsers(currentUserName, currentUserAvatar, roomUsers),
    [currentUserAvatar, currentUserName, roomUsers],
  );
  const mentionMatch = useMemo(
    () => getMentionMatch(draft, cursorIndex),
    [cursorIndex, draft],
  );
  const mentionSuggestions = useMemo(
    () => getMentionSuggestions(mentionUsers, mentionMatch),
    [mentionMatch, mentionUsers],
  );
  const showMentionSuggestions = Boolean(
    mentionMatch && mentionSuggestions.length,
  );
  const activeMentionIndex = Math.min(
    selectedMentionIndex,
    Math.max(0, mentionSuggestions.length - 1),
  );

  const updateDraft = useCallback(
    (nextDraft: string, nextCursorIndex: number): void => {
      setSharedDraft(nextDraft);
      setCursorIndex(nextCursorIndex);
    },
    [setSharedDraft],
  );

  const updateCursor = useCallback((nextCursorIndex: number): void => {
    setCursorIndex(nextCursorIndex);
  }, []);

  const applyMention = useCallback(
    (user: MentionUser): void => {
      if (!mentionMatch) return;
      const nextDraft = `${draft.slice(0, mentionMatch.start)}@${user.name} ${draft.slice(mentionMatch.end)}`;
      setSharedDraft(nextDraft);
      setActiveMentionIndex(0);
      window.requestAnimationFrame(() => {
        const nextCursor = mentionMatch.start + user.name.length + 2;
        textareaRef.current?.focus();
        textareaRef.current?.setSelectionRange(nextCursor, nextCursor);
        setCursorIndex(nextCursor);
      });
    },
    [draft, mentionMatch, setSharedDraft],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>): void => {
      if (event.nativeEvent.isComposing || event.keyCode === 229) return;
      if (showMentionSuggestions) {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          setActiveMentionIndex(
            activeMentionIndex >= mentionSuggestions.length - 1
              ? 0
              : activeMentionIndex + 1,
          );
          return;
        }
        if (event.key === "ArrowUp") {
          event.preventDefault();
          setActiveMentionIndex(
            activeMentionIndex <= 0
              ? mentionSuggestions.length - 1
              : activeMentionIndex - 1,
          );
          return;
        }
        if (
          (event.key === "Enter" && !event.shiftKey) ||
          event.key === "Tab"
        ) {
          event.preventDefault();
          applyMention(mentionSuggestions[activeMentionIndex]);
          return;
        }
        if (event.key === "Escape") {
          event.preventDefault();
          setCursorIndex(0);
          return;
        }
      }
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        void send();
      }
    },
    [
      activeMentionIndex,
      applyMention,
      mentionSuggestions,
      send,
      showMentionSuggestions,
    ],
  );

  const keyword = mentionMatch?.keyword;
  const [previousKeyword, setPreviousKeyword] = useState(keyword);
  if (previousKeyword !== keyword) {
    setPreviousKeyword(keyword);
    setActiveMentionIndex(0);
  }

  return {
    draft,
    sending,
    textareaRef,
    mentionSuggestions,
    activeMentionIndex,
    showMentionSuggestions,
    updateDraft,
    updateCursor,
    applyMention,
    handleKeyDown,
    send,
  };
};
