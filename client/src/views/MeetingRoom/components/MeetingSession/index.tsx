import { authClient } from "@/lib/auth/auth-client";
import type { ReactElement } from "react";
import { useParams } from "react-router-dom";
import type { LocalMedia } from "../../hooks/useLocalMedia";
import { useMeetingChat } from "./hooks/useMeetingChat";
import { useMeetingPanels } from "./hooks/useMeetingPanels";
import { useMeetingParticipants } from "./hooks/useMeetingParticipants";
import { useMeetingPing } from "./hooks/useMeetingPing";
import { useMeetingSession } from "./hooks/useMeetingSession";
import { useMeetingStage } from "./hooks/useMeetingStage";
import { useRoomActions } from "./hooks/useRoomActions";
import { deriveConnectionStatus } from "./model/connectionStatus";
import type { MeetingRoomProps } from "../../types";
import { DeviceErrorDialog } from "./DeviceErrorDialog";
import { MeetingExitDialog } from "./MeetingExitDialog";
import { MeetingSessionView } from "./MeetingSessionView";

/**
 * 聚合并导出会中主组件：持有会话、Ping、媒体和聊天状态，组合四区视图与设备/退出弹窗。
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
  const { pingMs, route } = useMeetingPing({
    status: session.status,
    peerStatuses: session.peerStatuses,
    pingRoom: session.pingRoom,
  });
  const connectionStatus = deriveConnectionStatus({
    status: session.status,
    pingMs,
    route,
    error: session.connectionError,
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
  const stage = useMeetingStage(participants);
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
      <MeetingSessionView
        invitation={{
          id: roomId,
          title: meetingTitle,
          startTime: meetingStartTime,
          accessToken: meetingAccessToken,
        }}
        connectionStatus={connectionStatus}
        onRetryConnection={session.retryJoin}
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
      <DeviceErrorDialog
        errors={media.errors}
        onDismiss={media.clearError}
      />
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
