import WorkspacePageHeader from "@/components/layout/workspace/WorkspacePageHeader";
import WorkspacePageShell from "@/components/layout/workspace/WorkspacePageShell";
import MobileHeaderActionButton from "@/components/layout/mobile/MobileHeaderActionButton";
import MobileSecondaryHeader from "@/components/layout/mobile/MobileSecondaryHeader";
import CreateMeetingModal from "@/components/meeting/CreateMeetingModal";
import { Button } from "@/components/ui/button";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useIsMobile } from "@/hooks/useIsMobile";
import { Plus, Video } from "lucide-react";
import { useState, type ReactElement } from "react";
import MeetingAgenda from "./components/MeetingAgenda";
import { meetingStart, type AgendaStatus } from "./model/meetingAgenda";
import "./style.css";

/**
 * @returns 使用统一桌面工作区容器、真实会议列表与共享创建表单的会议路由。
 */
export default function MeetingManager(): ReactElement {
  useDocumentTitle("会议");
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

  const agenda = (
    <MeetingAgenda date={date} onDate={setDate} status={status} onStatus={setStatus} />
  );
  const content = mobile ? (
    <div className="home-workspace meetings-page">
      <MobileSecondaryHeader
        title="会议"
        action={
          <MobileHeaderActionButton
            label="创建会议"
            icon={Plus}
            tone="primary"
            onClick={() => setCreateOpen(true)}
          />
        }
      />
      <div className="meetings-content">{agenda}</div>
    </div>
  ) : (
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
            variant="primary"
            size="lg"
            icon={<Plus aria-hidden="true" />}
            onClick={() => setCreateOpen(true)}
          >
            创建会议
          </Button>
        }
      />
      {agenda}
    </WorkspacePageShell>
  );

  // 断点切换只替换议程布局，表单数据在桌面弹窗与手机 Sheet 之间延续。
  return (
    <>
      {content}
      {createModal}
    </>
  );
}
