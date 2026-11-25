import { useCallback, useState } from "react";

export type MeetingPanelsResult = {
  isCommentOpen: boolean;
  isParticipantOpen: boolean;
  unreadCommentCount: number;
  closeComment: () => void;
  closeParticipants: () => void;
  toggleComment: () => void;
  toggleParticipants: () => void;
};

export const useMeetingPanels = (
  commentCount: number,
): MeetingPanelsResult => {
  const [isCommentOpen, setIsCommentOpen] = useState(false);
  const [isParticipantOpen, setIsParticipantOpen] = useState(false);
  const [unreadCommentCount, setUnreadCommentCount] = useState(0);
  const [previousCount, setPreviousCount] = useState(0);
  if (previousCount !== commentCount) {
    setPreviousCount(commentCount);
    if (!isCommentOpen && commentCount > previousCount) {
      setUnreadCommentCount(unreadCommentCount + commentCount - previousCount);
    }
  }
  if (isCommentOpen && unreadCommentCount) setUnreadCommentCount(0);

  const closeComment = useCallback((): void => {
    setIsCommentOpen(false);
  }, []);

  const closeParticipants = useCallback((): void => {
    setIsParticipantOpen(false);
  }, []);

  const toggleComment = useCallback((): void => {
    setIsCommentOpen((previous) => {
      if (!previous) setIsParticipantOpen(false);
      return !previous;
    });
  }, []);

  const toggleParticipants = useCallback((): void => {
    setIsParticipantOpen((previous) => {
      if (!previous) setIsCommentOpen(false);
      return !previous;
    });
  }, []);

  return {
    isCommentOpen,
    isParticipantOpen,
    unreadCommentCount,
    closeComment,
    closeParticipants,
    toggleComment,
    toggleParticipants,
  };
};
