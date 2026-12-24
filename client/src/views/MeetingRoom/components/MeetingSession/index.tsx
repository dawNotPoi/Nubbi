import { useIsMobile } from "@/hooks/useIsMobile";
import { authClient } from "@/lib/auth/auth-client";
import { useCallback, useState, type ReactElement } from "react";
import { useParams } from "react-router-dom";
import type { LocalMedia } from "../../hooks/useLocalMedia";
import type { MeetingRoomProps } from "../../types";
import { DeviceErrorDialog } from "./DeviceErrorDialog";
import { useMeetingChat } from "./hooks/useMeetingChat";
import { useMeetingPanels } from "./hooks/useMeetingPanels";
import { useMeetingParticipants } from "./hooks/useMeetingParticipants";
import { useMeetingSession } from "./hooks/useMeetingSession";
import { useMeetingStage } from "./hooks/useMeetingStage";
import { useRoomActions } from "./hooks/useRoomActions";
import { MeetingExitDialog } from "./MeetingExitDialog";
import { MeetingSessionView } from "./MeetingSessionView";
import { ParticipantSpeakingMonitor } from "./ParticipantSpeakingMonitor";

/**
 * 聚合并导出会中主组件：仅持有低频会话、媒体和聊天状态，高频 RTT 由顶栏与成员徽章叶子通过 Jotai 独立订阅。
 * @param props 已主动加入的会议信息及准备好的本地媒体。
 * @returns 实际会议会话、设备错误弹窗与退出确认弹窗。
 */
export default function MeetingSession({
  meetingTitle = "",
  meetingHostId = "",
  meetingStartTime,
  meetingAccessToken,
  onAccessRejected,
  media,
}: MeetingRoomProps & { media: LocalMedia }): ReactElement {
  const { roomId = "" } = useParams();
  const { data: authSession } = authClient.useSession();
  const user = authSession?.user;
  const session = useMeetingSession({
    roomId,
    meetingAccessToken,
    media,
    onAccessRejected,
  });
  const { participants, remoteUsers } = useMeetingParticipants({
    user: user ?? undefined,
    roomUsers: session.roomUsers,
    localPeerId: session.localPeerId,
    remoteStreams: session.remoteStreams,
    mediaStream: media.stream,
    videoEnabled: media.video.open || media.sharing,
    audioEnabled: media.audio.open,
    screenSharing: media.sharing,
  });
  const panels = useMeetingPanels(session.meetingComments.length);
  const isMobile = useIsMobile();
  const [speakingIds, setSpeakingIds] = useState<ReadonlySet<string>>(() => new Set());
  const updateSpeaking = useCallback((participantId: string, speaking: boolean): void => {
    setSpeakingIds((previous) => {
      if (previous.has(participantId) === speaking) return previous;
      const next = new Set(previous);
      if (speaking) next.add(participantId);
      else next.delete(participantId);
      return next;
    });
  }, []);
  const stage = useMeetingStage(participants, speakingIds, { isMobile });
  const isHost = Boolean(user?.id && user.id === meetingHostId);
  const actions = useRoomActions({ roomId, media, session, isHost });
  const chat = useMeetingChat(actions.sendComment);

  /**
   * 切换屏幕共享开关，不改变摄像头原有状态。
   * @returns 无返回值。
   */
  function toggleScreenShare(): void {
    if (media.sharing) media.stopScreenShare();
    else void media.startScreenShare();
  }

  return (
    <>
      {participants.map((participant) => (
        <ParticipantSpeakingMonitor
          key={participant.id}
          participant={participant}
          onSpeakingChange={updateSpeaking}
        />
      ))}
      <MeetingSessionView
        isMobile={isMobile}
        speakingIds={speakingIds}
        invitation={{
          id: roomId,
          title: meetingTitle,
          startTime: meetingStartTime,
          accessToken: meetingAccessToken,
        }}
        connection={{
          status: session.status,
          error: session.connectionError,
          pingRoom: session.pingRoom,
          onRetry: session.retryJoin,
        }}
        participants={participants}
        stage={stage}
        panels={panels}
        conversation={{
          currentUserId: user?.id || "",
          currentUserName: user?.name || "我",
          currentUserAvatar: user?.image || "",
          roomUsers: remoteUsers,
          comments: session.meetingComments,
          chat,
        }}
        controls={{
          devices: media.devices,
          videoStatus: media.video,
          audioStatus: media.audio,
          busy: media.busy,
          isScreenSharing: media.sharing,
          endActionLabel: "离开会议",
          ending: actions.ending,
          onToggleDevice: (kind, enabled) => void media.toggle(kind, enabled),
          onSwitchDevice: (kind, id) =>
            void media.select(kind === "audioinput" ? "audio" : "video", id),
          onToggleScreenShare: toggleScreenShare,
          onEndMeeting: actions.openExit,
        }}
      />
      <DeviceErrorDialog errors={media.errors} onDismiss={media.clearError} />
      {actions.exitOpen && (
        <MeetingExitDialog
          open
          isHost={isHost}
          busy={actions.ending}
          onCancel={actions.closeExit}
          onLeave={actions.leave}
          onEnd={actions.end}
        />
      )}
    </>
  );
}
