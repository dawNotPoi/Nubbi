import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { X } from "lucide-react";
import type { ReactElement } from "react";
import type {
  MeetingComment,
  StageParticipant,
  VideoRoomUser,
} from "../../../types";
import type { MeetingChat } from "../hooks/useMeetingChat";
import type { MeetingPanels } from "../hooks/useMeetingPanels";
import CommentPanel from "./CommentPanel";
import ParticipantSidebar from "./ParticipantSidebar";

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
 * 聚合并导出会中协作面板组件：内部统一组合成员与聊天子包，按平台渲染桌面页签抽屉或手机底部浮层。
 * @param props 平台标记、面板状态、成员与聚焦状态、聊天数据及成员点击聚焦回调。
 * @returns 当前打开的协作面板；收起时返回空节点以释放舞台宽度。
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
  if (!activePanel) return null;

  if (isMobile) {
    return activePanel === "participants" ? (
      <ParticipantSidebar
        participants={participants}
        speakingIds={speakingIds}
        focusedParticipantId={focusedParticipantId}
        canFocus={canFocusParticipant}
        onClose={closePanel}
        onSelectParticipant={onSelectParticipant}
      />
    ) : (
      <CommentPanel {...conversation} onClose={closePanel} />
    );
  }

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
          <TabsList
            aria-label="会议协作页签"
            className="meeting-room__side-tablist"
          >
            <TabsTrigger value="participants">
              成员{" "}
              <span className="meeting-room__side-tab-count">
                {participants.length}
              </span>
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
          <ParticipantSidebar
            participants={participants}
            speakingIds={speakingIds}
            focusedParticipantId={focusedParticipantId}
            canFocus={canFocusParticipant}
            onSelectParticipant={onSelectParticipant}
          />
        </TabsContent>
        <TabsContent value="chat" className="meeting-room__side-content">
          <CommentPanel {...conversation} />
        </TabsContent>
      </Tabs>
    </aside>
  );
}
