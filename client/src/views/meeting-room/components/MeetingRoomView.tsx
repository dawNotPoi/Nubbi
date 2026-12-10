import { useIsMobile } from "@/hooks/useIsMobile";
import { useCallback, useState, type ComponentProps, type ReactElement } from "react";
import type { MeetingPanels } from "../hooks/use-meeting-panels";
import type { MeetingStage } from "../hooks/use-meeting-stage";
import type { StageParticipant } from "../types";
import { CommentFeedback } from "./CommentFeedback";
import CommentPanel from "./CommentPanel";
import { ConnectionAlertBanner } from "./connection-diagnostics";
import MainVideoStage from "./MainVideoStage";
import { MeetingSidePanel } from "./MeetingSidePanel";
import { MeetingTopBar } from "./MeetingTopBar";
import ParticipantSidebar from "./ParticipantSidebar";
import { ParticipantSpeakingMonitor } from "./ParticipantSpeakingMonitor";
import { RemoteAudio } from "./remote-audio";
import VideoControls from "./VideoControls";
import "../meeting-room.css";

type MeetingRoomViewProps = {
  invitation: ComponentProps<typeof MeetingTopBar>["invitation"];
  diagnostics: ComponentProps<typeof ConnectionAlertBanner>;
  participants: StageParticipant[];
  stage: MeetingStage;
  panels: MeetingPanels;
  conversation: Omit<ComponentProps<typeof CommentPanel>, "onClose">;
  controls: Omit<ComponentProps<typeof VideoControls>, "panels" | "participantCount">;
};

/**
 * 装配会中四区与独立远端音频，按平台选择协作栏或手机浮层。
 * @param props 会议视图所需的邀请、连接、成员、聊天及控制状态。
 * @returns 会中页面，移动端复用同一套业务数据与操作。
 */
export default function MeetingRoomView({
  invitation, diagnostics, participants, stage, panels, conversation, controls,
}: MeetingRoomViewProps): ReactElement {
  const isMobile = useIsMobile();
  const [speakingIds, setSpeakingIds] = useState<ReadonlySet<string>>(() => new Set());

  /** @param participantId 发言成员的标识。@param speaking 当前是否说话。@returns 无；两种成员视图同时更新。 */
  const updateSpeaking = useCallback((participantId: string, speaking: boolean): void => {
    setSpeakingIds((previous) => {
      if (previous.has(participantId) === speaking) return previous;
      const next = new Set(previous);
      if (speaking) next.add(participantId);
      else next.delete(participantId);
      return next;
    });
  }, []);

  /** @param participantId 被选中的成员。@returns 无；手机固定后收起成员浮层以展示主画面。 */
  function selectParticipant(participantId: string): void {
    stage.togglePin(participantId);
    if (isMobile) panels.closePanel();
  }

  const closeMobilePanel = isMobile ? panels.closePanel : undefined;
  const memberList = (
    <ParticipantSidebar participants={participants} speakingIds={speakingIds}
      pinnedParticipantId={stage.pinnedParticipantId} onClose={closeMobilePanel} onSelectParticipant={selectParticipant} />
  );
  const chatPanel = <CommentPanel {...conversation} onClose={closeMobilePanel} />;

  return (
    <div className="meeting-room">
      <MeetingTopBar invitation={invitation} connection={diagnostics.connection} stage={stage} />
      <ConnectionAlertBanner {...diagnostics} />
      <RemoteAudio participants={participants} />
      {participants.map((participant) => (
        <ParticipantSpeakingMonitor key={participant.id} participant={participant} onSpeakingChange={updateSpeaking} />
      ))}
      <main className="meeting-room__body">
        <MainVideoStage stage={stage} speakingIds={speakingIds} />
        {isMobile ? (
          <>
            {panels.activePanel === "participants" && memberList}
            {panels.activePanel === "chat" && chatPanel}
          </>
        ) : (
          <MeetingSidePanel panels={panels} participantCount={participants.length} participants={memberList} chat={chatPanel} />
        )}
      </main>
      {panels.activePanel !== "chat" && (
        <CommentFeedback chat={conversation.chat} onOpenChat={() => panels.openPanel("chat")} />
      )}
      <VideoControls {...controls} panels={panels} participantCount={participants.length} />
    </div>
  );
}
