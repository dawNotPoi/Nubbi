import type { MeetingComment } from "@shared/contracts/meeting";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { X } from "lucide-react";
import type { MouseEvent, ReactElement } from "react";
import type { StageParticipant, VideoRoomUser } from "../../../types";
import type { MeetingChat } from "../hooks/useMeetingChat";
import type { MeetingPanels } from "../hooks/useMeetingPanels";
import CommentPanel from "./CommentPanel";
import ParticipantSidebar from "./ParticipantSidebar";
import "./style.css";

type MeetingSidePanelProps = {
  isMobile: boolean;
  panels: MeetingPanels;
  participants: StageParticipant[];
  speakingIds: ReadonlySet<string>;
  focusedParticipantId?: string;
  canFocusParticipant: boolean;
  onSelectParticipant: (participantId: string) => void;
  conversation: {
    currentUserId: string;
    currentUserName: string;
    currentUserAvatar: string;
    roomUsers: VideoRoomUser[];
    comments: MeetingComment[];
    chat: MeetingChat;
  };
};

/**
 * 触屏轻点按钮时若先让输入框失焦，键盘会在 click 前收起，按钮随面板移出指尖。
 * @param event 聊天面板内的按下事件，键盘导航和内容滚动仍使用默认行为。
 * @returns 无返回值。
 */
function keepComposerFocus(event: MouseEvent<HTMLDivElement>): void {
  const focused = document.activeElement;
  if (
    event.button === 0 &&
    focused instanceof HTMLTextAreaElement &&
    event.currentTarget.contains(focused) &&
    event.target instanceof Element &&
    event.target.closest("button")
  ) {
    event.preventDefault();
  }
}

/**
 * 聚合并导出会中协作面板组件：内部统一组合成员与聊天子包，按平台渲染桌面页签抽屉或手机底部浮层。
 * @param props 平台标记、面板状态、成员与聚焦状态、聊天数据及成员点击聚焦回调。
 * @returns 桌面协作栏或由共享 Sheet 管理焦点、滚动与收起动效的手机面板。
 */
export default function MeetingSidePanel({
  isMobile,
  panels,
  participants,
  speakingIds,
  focusedParticipantId,
  canFocusParticipant,
  onSelectParticipant,
  conversation,
}: MeetingSidePanelProps): ReactElement | null {
  const { activePanel, unreadCommentCount, openPanel, closePanel } = panels;
  const members = (
    <ParticipantSidebar
      participants={participants}
      speakingIds={speakingIds}
      focusedParticipantId={focusedParticipantId}
      canFocus={canFocusParticipant}
      onSelectParticipant={onSelectParticipant}
    />
  );
  const chat = <CommentPanel {...conversation} />;

  if (isMobile) {
    return (
      <>
        <Sheet open={activePanel === "participants"} onOpenChange={(open) => !open && closePanel()}>
          <SheetContent
            className="meeting-sheet meeting-room__members-sheet"
            header={<SheetTitle>参会成员 · {participants.length}</SheetTitle>}
            showClose
          >
            {members}
          </SheetContent>
        </Sheet>
        <Sheet open={activePanel === "chat"} onOpenChange={(open) => !open && closePanel()}>
          <SheetContent
            className="meeting-sheet meeting-room__chat-sheet"
            onMouseDownCapture={keepComposerFocus}
            header={<SheetTitle>聊天</SheetTitle>}
            showClose
          >
            {chat}
          </SheetContent>
        </Sheet>
      </>
    );
  }

  if (!activePanel) return null;
  return (
    <aside className="meeting-room__side-panel" aria-label="会议协作">
      <Tabs
        value={activePanel}
        className="meeting-room__side-tabs"
        onValueChange={(value) => {
          if (value === "participants" || value === "chat") openPanel(value);
        }}
      >
        <div className="meeting-room__side-header">
          <TabsList aria-label="会议协作页签" className="meeting-room__side-tablist">
            <TabsTrigger value="participants">
              成员 <span className="meeting-room__side-tab-count">{participants.length}</span>
            </TabsTrigger>
            <TabsTrigger value="chat">
              聊天
              {unreadCommentCount > 0 && (
                <span
                  className="meeting-room__unread-dot"
                  role="img"
                  aria-label={`${unreadCommentCount} 条未读消息`}
                />
              )}
            </TabsTrigger>
          </TabsList>
          <Button
            variant="ghost"
            size="icon-xs"
            pressable
            className="meeting-room__side-close"
            aria-label="关闭协作栏"
            title="关闭协作栏"
            onClick={closePanel}
          >
            <X size={14} aria-hidden="true" />
          </Button>
        </div>
        <TabsContent value="participants" className="meeting-room__side-content">
          {members}
        </TabsContent>
        <TabsContent value="chat" className="meeting-room__side-content">
          {chat}
        </TabsContent>
      </Tabs>
    </aside>
  );
}
