// 首页热更新时重建局部状态，避免动作 Hook 结构调整后继续复用旧状态槽。
// @refresh reset
import WorkspacePageHeader from "@/components/layout/workspace/WorkspacePageHeader";
import WorkspacePageShell from "@/components/layout/workspace/WorkspacePageShell";
import CreateMeetingModal from "@/components/meeting/CreateMeetingModal";
import { Button } from "@/components/ui/button";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { useIsMobile } from "@/hooks/useIsMobile";
import { authClient } from "@/lib/auth/auth-client";
import { SquarePen, Video } from "lucide-react";
import { useState, type ReactElement } from "react";
import { useHomeClock } from "./hooks/useHomeClock";
import HomeCreateNoteButton from "./components/HomeCreateNoteButton";
import MobileHome from "./components/MobileHome";
import RecentFiles from "./components/RecentFiles";
import RecentMeetings from "./components/RecentMeetings";
import RecentNoteList from "./components/RecentNoteList";

/**
 * 桌面首页按最近笔记、近期会议和最近文件单轴排布，工具栏复用真实业务入口。
 * @param props 打开首页共享会议表单的回调。
 * @returns 桌面工作台。
 */
function DesktopHome({ onCreateMeeting }: { onCreateMeeting: () => void }): ReactElement {
  const { data: session } = authClient.useSession();
  const now = useHomeClock();
  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? "早上好" : hour < 18 ? "下午好" : "晚上好";
  const name = session?.user.name?.trim();
  return (
    <WorkspacePageShell className="home-workspace">
      <WorkspacePageHeader
        className="flex-nowrap!"
        title={name ? `${greeting}，${name}` : greeting}
        actions={
          <div className="flex items-center gap-2" role="group" aria-label="快捷操作">
            <HomeCreateNoteButton
              variant="primary"
              size="lg"
              icon={<SquarePen aria-hidden="true" />}
            />
            <Button
              variant="outline"
              size="lg"
              icon={<Video aria-hidden="true" />}
              aria-haspopup="dialog"
              onClick={onCreateMeeting}
            >
              创建会议
            </Button>
          </div>
        }
      />
      <div className="space-y-10 pt-3">
        <RecentNoteList />
        <RecentMeetings timestamp={now} />
        <RecentFiles />
      </div>
    </WorkspacePageShell>
  );
}

/**
 * 会议表单保留在布局切换边界外，避免窗口变化时丢失尚未提交的输入。
 * @returns 首页。
 */
export default function HomePage(): ReactElement {
  useDocumentTitle("首页");
  const HomeContent = useIsMobile() ? MobileHome : DesktopHome;
  const [meetingOpen, setMeetingOpen] = useState(false);
  return (
    <>
      <HomeContent onCreateMeeting={() => setMeetingOpen(true)} />
      <CreateMeetingModal open={meetingOpen} onClose={() => setMeetingOpen(false)} />
    </>
  );
}
