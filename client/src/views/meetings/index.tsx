import { Header } from "@/components/layout/Header";
import MobileSecondaryHeader from "@/components/layout/MobileSecondaryHeader";
import { CreateMeetingModal } from "@/components/meeting/create-meeting-modal";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/useIsMobile";
import { Plus, Video } from "lucide-react";
import { useState, type ReactElement } from "react";
import MeetingManage from "./components/meeting-manage";
import { meetingStart, type AgendaStatus } from "./model/meeting-manage";
import "./meetings.css";

/** @returns 使用工作区导航、真实会议列表与共享创建表单的会议路由。 */
export default function Meetings(): ReactElement {
  const mobile = useIsMobile();
  const [createOpen, setCreateOpen] = useState(false);
  const [date, setDate] = useState<string | null>(null);
  const [status, setStatus] = useState<AgendaStatus>("upcoming");
  return <div className="home-workspace meetings-page">
    {mobile ? <MobileSecondaryHeader title="会议" action={<Button size="icon" variant="ghost" aria-label="创建会议" onClick={() => setCreateOpen(true)}><Plus /></Button>} /> :
      <Header><nav aria-label="面包屑" className="flex items-center gap-2 px-2 text-[13px] text-text-muted"><span>工作区</span><span aria-hidden="true">/</span><span aria-current="page">会议</span></nav></Header>}
    <div className="meetings-content">
      {!mobile && <header className="meetings-heading"><h1><span><Video size={20} /></span>会议</h1>
        <Button variant="primary" className="h-9 px-4" icon={<Plus />} onClick={() => setCreateOpen(true)}>创建会议</Button></header>}
      <MeetingManage date={date} onDate={setDate} status={status} onStatus={setStatus} />
    </div>
    <CreateMeetingModal open={createOpen} initialDate={date} onClose={() => setCreateOpen(false)}
      onCreated={meeting => { setDate(meetingStart(meeting).format("YYYY-MM-DD")); setStatus("upcoming"); }} />
  </div>;
}
