import {
  WorkspacePageHeader,
  WorkspacePageShell,
} from "@/components/layout/workspace-page";
import MobileSecondaryHeader from "@/components/layout/MobileSecondaryHeader";
import { CreateMeetingModal } from "@/components/meeting/create-meeting-modal";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/useIsMobile";
import { Plus, Video } from "lucide-react";
import { useState, type ReactElement } from "react";
import MeetingManage from "./components/meeting-manage";
import { meetingStart, type AgendaStatus } from "./model/meeting-manage";
import "./meetings.css";

/** @returns 使用统一桌面工作区容器、真实会议列表与共享创建表单的会议路由。 */
export default function Meetings(): ReactElement {
  const mobile = useIsMobile();
  const [createOpen, setCreateOpen] = useState(false);
  const [date, setDate] = useState<string | null>(null);
  const [status, setStatus] = useState<AgendaStatus>("upcoming");

  const createModal = (
    <CreateMeetingModal
      open={createOpen}
      initialDate={date}
      onClose={() => setCreateOpen(false)}
      onCreated={(meeting) => {
        setDate(meetingStart(meeting).format("YYYY-MM-DD"));
        setStatus("upcoming");
      }}
    />
  );

  if (mobile) {
    return (
      <div className="home-workspace meetings-page">
        <MobileSecondaryHeader
          title="会议"
          action={
            <Button size="icon" variant="ghost" aria-label="创建会议" onClick={() => setCreateOpen(true)}>
              <Plus />
            </Button>
          }
        />
        <div className="meetings-content">
          <MeetingManage date={date} onDate={setDate} status={status} onStatus={setStatus} />
        </div>
        {createModal}
      </div>
    );
  }

  return (
    <WorkspacePageShell
      breadcrumbLabel="会议"
      className="home-workspace meetings-page"
      contentClassName="meetings-content"
    >
      <WorkspacePageHeader
        icon={<Video aria-hidden="true" />}
        title="会议"
        actions={
          <Button
            className="h-9 rounded-control px-4 font-medium"
            variant="primary"
            size="lg"
            icon={<Plus aria-hidden="true" />}
            onClick={() => setCreateOpen(true)}
          >
            创建会议
          </Button>
        }
      />
      <MeetingManage date={date} onDate={setDate} status={status} onStatus={setStatus} />
      {createModal}
    </WorkspacePageShell>
  );
}
