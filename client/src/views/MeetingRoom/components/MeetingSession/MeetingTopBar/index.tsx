import { MeetingInvitationButton } from "@/components/meeting/invitation";
import { Button } from "@/components/ui/button";
import { UserPlus } from "lucide-react";
import { useState, type ReactElement } from "react";
import type { MeetingStage } from "../hooks/useMeetingStage";
import type { DerivedConnectionStatus } from "../model/connectionStatus";
import ConnectionStatus from "./ConnectionStatus";
import { LayoutModeSelect } from "./LayoutModeSelect";

type MeetingTopBarProps = {
  invitation: {
    id: string;
    title: string;
    startTime?: string | number | Date;
    accessToken: string;
  };
  connectionStatus: DerivedConnectionStatus;
  onRetryConnection: () => void;
  stage: MeetingStage;
};

/**
 * 聚合并导出会中 46px 单行顶栏组件，展示会议标题、网络状态、布局下拉选择器与邀请入口。
 * @param props 会议邀请信息、派生网络状态、重连动作及舞台布局状态。
 * @returns 46px 单行会中顶栏。
 */
export default function MeetingTopBar({
  invitation,
  connectionStatus,
  onRetryConnection,
  stage,
}: MeetingTopBarProps): ReactElement {
  const [inviteOpen, setInviteOpen] = useState(false);
  const title = invitation.title || "会议";

  return (
    <header className="meeting-room__topbar">
      <div className="meeting-room__heading">
        <h1 title={title}>{title}</h1>
        <span className="meeting-room__divider" aria-hidden="true" />
        <ConnectionStatus
          derived={connectionStatus}
          onRetry={onRetryConnection}
        />
      </div>
      <div className="meeting-room__top-actions">
        <LayoutModeSelect layout={stage.layout} onChange={stage.setLayout} />
        <Button
          variant="outline"
          size="xs"
          pressable
          className="meeting-room__invite-btn"
          aria-label="邀请参会"
          title="邀请参会"
          onClick={() => setInviteOpen(true)}
        >
          <UserPlus size={13.5} aria-hidden="true" />
          <span className="meeting-room__top-label">邀请</span>
        </Button>
        {inviteOpen && (
          <MeetingInvitationButton
            {...invitation}
            initiallyOpen
            hideTrigger
            onClose={() => setInviteOpen(false)}
          />
        )}
      </div>
    </header>
  );
}
