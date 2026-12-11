import { useState, type ReactElement } from "react";
import { useParams } from "react-router-dom";
import MeetingAccess from "./components/MeetingAccess";
import MeetingLobby from "./components/MeetingLobby";
import MeetingSession from "./components/MeetingSession";
import { useLocalMedia } from "./hooks/useLocalMedia";
import type { MeetingRoomProps } from "./types";

/**
 * 会议室路由入口：依次串联访问校验、入会准备和会中三个阶段，并以房间 ID 为边界重建会话。
 * @returns 浏览器不支持 WebRTC 时的提示，或访问校验后对应阶段的会议室内容。
 */
export default function MeetingRoom(): ReactElement {
  const { roomId = "" } = useParams();
  if (
    typeof MediaStream === "undefined" ||
    typeof RTCPeerConnection === "undefined"
  ) {
    return (
      <div className="p-6">当前浏览器不支持音视频会议，请使用现代浏览器。</div>
    );
  }
  return (
    <MeetingAccess>
      {(props) => <PreparedMeetingRoom key={roomId} {...props} />}
    </MeetingAccess>
  );
}

/**
 * 在用户显式点击进入前保持准备状态，不挂载会议 Socket 连接。
 * @param props 已校验通过的会议参数与凭证。
 * @returns 入会准备页或已加入的会中主视图。
 */
function PreparedMeetingRoom(props: MeetingRoomProps): ReactElement {
  const media = useLocalMedia();
  const [joined, setJoined] = useState(false);

  if (!joined) {
    return (
      <MeetingLobby
        title={props.meetingTitle || ""}
        media={media}
        onJoin={() => {
          media.clearAllErrors();
          setJoined(true);
        }}
      />
    );
  }
  return <MeetingSession {...props} media={media} />;
}
