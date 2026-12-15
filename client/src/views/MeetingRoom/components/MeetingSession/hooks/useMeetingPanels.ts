import { useState } from "react";

/** 成员和聊天共用一个面板位置，手机端仍各自渲染独立浮层。 */
export type MeetingPanel = "participants" | "chat";

/** 当前打开的面板及面板关闭期间累计的聊天未读数。 */
export type MeetingPanels = {
  activePanel: MeetingPanel | null;
  unreadCommentCount: number;
  openPanel: (panel: MeetingPanel) => void;
  togglePanel: (panel: MeetingPanel) => void;
  closePanel: () => void;
};

/**
 * 集中处理面板互斥与未读计数，打开聊天时清零。
 * @param commentCount 当前房间已同步的聊天总数。
 * @returns 可供底栏、桌面页签和手机浮层共用的状态与操作。
 */
export function useMeetingPanels(commentCount: number): MeetingPanels {
  const [activePanel, setActivePanel] = useState<MeetingPanel | null>(null);
  const [unreadCommentCount, setUnreadCommentCount] = useState(0);
  const [previousCount, setPreviousCount] = useState(0);

  if (previousCount !== commentCount) {
    setPreviousCount(commentCount);
    if (activePanel !== "chat" && commentCount > previousCount) {
      setUnreadCommentCount((unread) => unread + commentCount - previousCount);
    }
  }

  function openPanel(panel: MeetingPanel): void {
    setActivePanel(panel);
    if (panel === "chat") setUnreadCommentCount(0);
  }

  function togglePanel(panel: MeetingPanel): void {
    if (activePanel === panel) {
      closePanel();
    } else {
      openPanel(panel);
    }
  }

  function closePanel(): void {
    setActivePanel(null);
  }

  return {
    activePanel,
    unreadCommentCount,
    openPanel,
    togglePanel,
    closePanel,
  };
}
