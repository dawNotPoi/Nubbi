import { authClient } from "@/lib/auth/auth-client";
import type { ReactElement } from "react";
import { useParams } from "react-router-dom";
import MeetingRoomView from "./components/MeetingRoomView";
import { MeetingExitDialog } from "./components/meeting-exit-dialog";
import { useMeetingPanels } from "./hooks/use-meeting-panels";
import { useMeetingParticipants } from "./hooks/use-meeting-participants";
import { useMeetingSession } from "./hooks/use-meeting-session";
import { useRoomActions } from "./hooks/use-room-actions";
import { useMeetingChat } from "./hooks/use-meeting-chat";
import { useMeetingStage } from "./hooks/use-meeting-stage";
import type { LocalMedia } from "./hooks/use-local-media";
import type { MeetingRoomProps } from "./types";

/**
 * 入会后持有会议会话、媒体和聊天状态，并将它们交给会中视图。
 * @param props 已主动加入的会议信息及准备好的媒体。
 * @returns 实际会议会话和退出确认。
 */
export function ActiveMeetingRoom({
  meetingTitle = "", meetingHostId = "", meetingStartTime, meetingAccessToken, onAccessRejected, media,
}: MeetingRoomProps & { media: LocalMedia }): ReactElement {
  const { roomId = "" } = useParams();
  const { data: authSession } = authClient.useSession();
  const user = authSession?.user;
  const session = useMeetingSession({ roomId, meetingAccessToken, media, onAccessRejected });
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

  /** @returns 无；根据当前共享状态转交原有的开始或停止操作。 */
  function toggleScreenShare(): void {
    if (media.sharing) media.stopScreenShare();
    else void media.startScreenShare();
  }

  return (
    <>
      <MeetingRoomView
        invitation={{ id: roomId, title: meetingTitle, startTime: meetingStartTime, accessToken: meetingAccessToken }}
        diagnostics={{
          connection: {
            status: session.status,
            peers: remoteUsers.map((member) => ({
              id: member.peerId,
              name: member.name || "参会成员",
              status: session.peerStatuses[member.peerId],
            })),
            iceWarning: session.iceWarning,
            onRetryPeer: session.retryPeer,
          },
          error: session.connectionError,
          mediaErrors: media.errors,
          onRetryConnection: session.retryJoin,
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
          onSwitchDevice: (kind, id) => void media.select(kind === "audioinput" ? "audio" : "video", id),
          onToggleScreenShare: toggleScreenShare,
          onEndMeeting: actions.openExit,
        }}
      />
      {actions.exitOpen && (
        <MeetingExitDialog open isHost={isHost} busy={actions.ending}
          onCancel={actions.closeExit} onLeave={actions.leave} onEnd={actions.end} />
      )}
    </>
  );
}
