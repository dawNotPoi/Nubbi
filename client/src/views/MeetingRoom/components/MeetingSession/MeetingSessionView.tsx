import { useIsMobile } from "@/hooks/useIsMobile";
import {
  useCallback,
  useState,
  type ComponentProps,
  type ReactElement,
} from "react";
import type { StageParticipant } from "../../types";
import type { MeetingPanels } from "./hooks/useMeetingPanels";
import type { MeetingStage } from "./hooks/useMeetingStage";
import type { DerivedConnectionStatus } from "./model/connectionStatus";
import { CommentFeedback } from "./CommentFeedback";
import MainVideoStage from "./MainVideoStage";
import MeetingSidePanel from "./MeetingSidePanel";
import MeetingTopBar from "./MeetingTopBar";
import { ParticipantSpeakingMonitor } from "./ParticipantSpeakingMonitor";
import { RemoteAudio } from "./RemoteAudio";
import VideoControls from "./VideoControls";
import "./style.css";

type MeetingSessionViewProps = {
  invitation: ComponentProps<typeof MeetingTopBar>["invitation"];
  connectionStatus: DerivedConnectionStatus;
  onRetryConnection: () => void;
  participants: StageParticipant[];
  stage: MeetingStage;
  panels: MeetingPanels;
  conversation: ComponentProps<typeof MeetingSidePanel>["conversation"];
  controls: Omit<
    ComponentProps<typeof VideoControls>,
    "panels" | "participantCount"
  >;
};

/**
 * 装配会中四区与独立远端音频，按平台将协作栏交由 MeetingSidePanel 统一承载。
 * @param props 会议视图所需的邀请、极简网络状态、成员、聊天及控制状态。
 * @returns 会中页面，移动端复用同一套业务数据与操作。
 */
export function MeetingSessionView({
  invitation,
  connectionStatus,
  onRetryConnection,
  participants,
  stage,
  panels,
  conversation,
  controls,
}: MeetingSessionViewProps): ReactElement {
  const isMobile = useIsMobile();
  const [speakingIds, setSpeakingIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const updateSpeaking = useCallback(
    (participantId: string, speaking: boolean): void => {
      setSpeakingIds((previous) => {
        if (previous.has(participantId) === speaking) return previous;
        const next = new Set(previous);
        if (speaking) next.add(participantId);
        else next.delete(participantId);
        return next;
      });
    },
    [],
  );

  const canFocusParticipant = !stage.isAudioOnly && participants.length > 1;
  const focusedParticipantId = canFocusParticipant
    ? stage.layout === "grid"
      ? stage.expandedParticipantId
      : (stage.expandedParticipantId ?? stage.activeParticipantId)
    : undefined;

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
      <MeetingTopBar
        invitation={invitation}
        connectionStatus={connectionStatus}
        onRetryConnection={onRetryConnection}
        stage={stage}
      />
      <RemoteAudio participants={participants} />
      {participants.map((participant) => (
        <ParticipantSpeakingMonitor
          key={participant.id}
          participant={participant}
          onSpeakingChange={updateSpeaking}
        />
      ))}
      <main className="meeting-room__body">
        <MainVideoStage
          stage={stage}
          speakingIds={speakingIds}
          connectionCapsule={connectionStatus.capsule}
          onRetryConnection={onRetryConnection}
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
        <CommentFeedback
          chat={conversation.chat}
          onOpenChat={() => panels.openPanel("chat")}
        />
      )}
      <VideoControls
        {...controls}
        panels={panels}
        participantCount={participants.length}
      />
    </div>
  );
}
