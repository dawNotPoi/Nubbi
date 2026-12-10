import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { X } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import type { MeetingPanels } from "../hooks/use-meeting-panels";

type MeetingSidePanelProps = {
  panels: MeetingPanels;
  participantCount: number;
  participants: ReactNode;
  chat: ReactNode;
};

/**
 * 在同一个桌面面板中切换成员与聊天，外框和标签栏在切换期间保持挂载。
 * @param props 面板状态、人数以及两个页签的内容。
 * @returns 当前打开的桌面协作栏；收起时释放舞台宽度。
 */
export function MeetingSidePanel({ panels, participantCount, participants, chat }: MeetingSidePanelProps): ReactElement | null {
  const { activePanel, unreadCommentCount, openPanel, closePanel } = panels;
  if (!activePanel) return null;

  return (
    <aside className="meeting-room__side-panel" aria-label="会议协作">
      <Tabs value={activePanel} className="meeting-room__side-tabs"
        onValueChange={(value) => {
          if (value === "participants" || value === "chat") openPanel(value);
        }}>
        <div className="meeting-room__side-header">
          <TabsList aria-label="会议协作页签" className="meeting-room__side-tablist">
            <TabsTrigger value="participants">
              成员 <span className="meeting-room__side-tab-count">{participantCount}</span>
            </TabsTrigger>
            <TabsTrigger value="chat">
              聊天
              {unreadCommentCount > 0 && (
                <span className="meeting-room__unread-dot" role="img" aria-label={`${unreadCommentCount} 条未读消息`} />
              )}
            </TabsTrigger>
          </TabsList>
          <Button variant="ghost" size="icon-xs" pressable className="meeting-room__side-close"
            aria-label="关闭协作栏" title="关闭协作栏" onClick={closePanel}>
            <X size={14} aria-hidden="true" />
          </Button>
        </div>
        <TabsContent value="participants" className="meeting-room__side-content">{participants}</TabsContent>
        <TabsContent value="chat" className="meeting-room__side-content">{chat}</TabsContent>
      </Tabs>
    </aside>
  );
}
