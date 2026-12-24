import type { ComponentProps, ReactElement } from "react";
import type { StageParticipant } from "../../types";
import type { MeetingPanels } from "./hooks/useMeetingPanels";
import type { MeetingStage } from "./hooks/useMeetingStage";
import { deriveConnectionCapsule, type ConnectionPhaseControl } from "./model/connectionStatus";
import { CommentFeedback } from "./CommentFeedback";
import MainVideoStage from "./MainVideoStage";
import MeetingSidePanel from "./MeetingSidePanel";
import MeetingTopBar from "./MeetingTopBar";
import { RemoteAudio } from "./RemoteAudio";
import VideoControls from "./VideoControls";
import "./style.css";

type MeetingSessionViewProps = {
  isMobile: boolean;
  speakingIds: ReadonlySet<string>;
  invitation: ComponentProps<typeof MeetingTopBar>["invitation"];
  connection: ConnectionPhaseControl;
  participants: StageParticipant[];
  stage: MeetingStage;
  panels: MeetingPanels;
  conversation: ComponentProps<typeof MeetingSidePanel>["conversation"];
  controls: Omit<ComponentProps<typeof VideoControls>, "panels" | "participantCount" | "isMobile">;
};

/**
 * 装配会中四区与独立远端音频，按平台将协作栏交由 MeetingSidePanel 统一承载；不持有高频 RTT 状态。
 * @param props 会议视图所需的邀请、低频连接阶段控制、成员、聊天及控制状态。
 * @returns 会中页面，移动端复用同一套业务数据与操作。
 */
export function MeetingSessionView({
  isMobile,
  speakingIds,
  invitation,
  connection,
  participants,
  stage,
  panels,
  conversation,
  controls,
}: MeetingSessionViewProps): ReactElement {
  const canFocusParticipant = participants.length > 1;
  const focusedParticipantId = canFocusParticipant
    ? stage.layout === "grid"
      ? stage.expandedParticipantId
      : (stage.expandedParticipantId ?? stage.activeParticipantId)
    : undefined;
  const connectionCapsule = deriveConnectionCapsule(connection.status);

  /**
   * 聚焦选中的参会成员画面；手机端选人后顺带收起成员浮层展示主画面。
   * @param participantId 被选中的成员标识。
   * @returns 无返回值。
   */
  function selectParticipant(participantId: string): void {
    if (!canFocusParticipant) return;
    stage.focusParticipant(participantId);
    if (isMobile) panels.closePanel();
  }

  return (
    <div className="meeting-room">
      <MeetingTopBar invitation={invitation} connection={connection} stage={stage} />
      <RemoteAudio participants={participants} />
      <main className="meeting-room__body">
        <MainVideoStage
          isMobile={isMobile}
          stage={stage}
          speakingIds={speakingIds}
          connectionCapsule={connectionCapsule}
          onRetryConnection={connection.onRetry}
        />
        <MeetingSidePanel
          isMobile={isMobile}
          panels={panels}
          participants={participants}
          speakingIds={speakingIds}
          focusedParticipantId={focusedParticipantId}
          canFocusParticipant={canFocusParticipant}
          onSelectParticipant={selectParticipant}
          conversation={conversation}
        />
      </main>
      {panels.activePanel !== "chat" && (
        <CommentFeedback chat={conversation.chat} onOpenChat={() => panels.openPanel("chat")} />
      )}
      <VideoControls
        {...controls}
        isMobile={isMobile}
        panels={panels}
        participantCount={participants.length}
      />
    </div>
  );
}
