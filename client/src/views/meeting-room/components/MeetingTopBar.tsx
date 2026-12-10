import { MeetingInvitationButton } from "@/components/meeting/invitation";
import { Button } from "@/components/ui/button";
import { Eye, EyeOff, Grid2X2, Monitor, UserPlus } from "lucide-react";
import { useId, useState, type ReactElement } from "react";
import type { MeetingLayout, MeetingStage } from "../hooks/use-meeting-stage";
import { ConnectionStatusPopover, type ConnectionDiagnostics } from "./connection-diagnostics";

type MeetingTopBarProps = {
  invitation: {
    id: string;
    title: string;
    startTime?: string | number | Date;
    accessToken: string;
  };
  connection: ConnectionDiagnostics;
  stage: MeetingStage;
};

const LAYOUT_OPTIONS = [
  { value: "grid", label: "宫格", icon: Grid2X2 },
  { value: "presentation", label: "演示", icon: Monitor },
] satisfies { value: MeetingLayout; label: string; icon: typeof Monitor }[];

/**
 * 集中展示会议身份、连接状态和只影响本地的画面操作。
 * @param props 会议邀请信息、诊断状态及舞台操作。
 * @returns 单行标题栏与键盘可操作的布局单选组。
 */
export function MeetingTopBar({ invitation, connection, stage }: MeetingTopBarProps): ReactElement {
  const layoutGroup = useId();
  const [inviteOpen, setInviteOpen] = useState(false);
  const SelfIcon = stage.isSelfHidden ? Eye : EyeOff;
  const selfLabel = stage.isSelfHidden ? "显示本机画面" : "隐藏本机画面";
  const title = invitation.title || "会议";

  return (
    <header className="meeting-room__topbar">
      <div className="meeting-room__heading">
        <h1 title={title}>{title}</h1>
        <span className="meeting-room__divider" aria-hidden="true" />
        <ConnectionStatusPopover {...connection} />
      </div>
      <div className="meeting-room__top-actions">
        <div role="radiogroup" aria-label="画面布局" className="meeting-room__layout-options">
          {LAYOUT_OPTIONS.map(({ value, label, icon: Icon }) => (
            <label key={value} className="meeting-room__layout-option" title={label}>
              <input type="radio" name={layoutGroup} value={value} aria-label={label}
                checked={stage.layout === value} onChange={() => stage.setLayout(value)} />
              <span><Icon size={13} aria-hidden="true" /><span className="meeting-room__top-label">{label}</span></span>
            </label>
          ))}
        </div>
        <div className="meeting-room__self-control">
          {stage.isSelfHidden && (
            <span className="meeting-room__hidden-self-pill" role="status">已隐藏自己</span>
          )}
          <Button variant="ghost" size="icon-sm" pressable className="meeting-room__self-toggle"
            aria-pressed={stage.isSelfHidden} aria-label={selfLabel} title={selfLabel} onClick={stage.toggleSelfPreview}>
            <SelfIcon size={15} aria-hidden="true" />
          </Button>
        </div>
        <Button variant="outline" size="xs" pressable className="meeting-room__invite-btn"
          aria-label="邀请参会" title="邀请参会" onClick={() => setInviteOpen(true)}>
          <UserPlus size={13.5} aria-hidden="true" />
          <span className="meeting-room__top-label">邀请</span>
        </Button>
        {inviteOpen && (
          <MeetingInvitationButton {...invitation} initiallyOpen hideTrigger onClose={() => setInviteOpen(false)} />
        )}
      </div>
    </header>
  );
}
