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

  /** @param panel 要打开的面板。@returns 无；进入聊天时清除底栏未读。 */
  function openPanel(panel: MeetingPanel): void {
    setActivePanel(panel);
    if (panel === "chat") setUnreadCommentCount(0);
  }

  /** @param panel 底栏按钮对应的面板。@returns 无；再次点击当前面板时收起。 */
  function togglePanel(panel: MeetingPanel): void {
    if (activePanel === panel) {
      closePanel();
    } else {
      openPanel(panel);
    }
  }

  /** @returns 无；收起当前协作面板。 */
  function closePanel(): void {
    setActivePanel(null);
  }

  return { activePanel, unreadCommentCount, openPanel, togglePanel, closePanel };
}
