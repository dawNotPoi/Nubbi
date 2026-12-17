// 首页热更新时重建局部状态，避免动作 Hook 结构调整后继续复用旧状态槽。
// @refresh reset
import { Header } from "@/components/layout/Header";
import CreateMeetingModal from "@/components/meeting/CreateMeetingModal";
import { useIsMobile } from "@/hooks/useIsMobile";
import { authClient } from "@/lib/auth/auth-client";
import { useState, type ReactElement } from "react";
import MobileHome from "./components/MobileHome";
import RecentMeetings from "./components/RecentMeetings";
import RecentNoteList from "./components/RecentNoteList";

/**
 * 桌面首页以横向笔记和纵向日程承载内容，工具栏复用真实业务入口。
 * @param props 打开首页共享会议表单的回调。
 * @returns 桌面工作台。
 */
function DesktopHome({ onCreateMeeting }: { onCreateMeeting: () => void }): ReactElement {
  const { data: session } = authClient.useSession();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "上午好" : hour < 18 ? "下午好" : "晚上好";
  return (
    <div className="home-workspace min-h-full text-text-primary">
      <Header className="bg-canvas/95" />
      <main className="mx-auto max-w-[1120px] space-y-10 px-7 pb-14 pt-5 lg:px-10 lg:pt-10">
        <div className="pb-1">
          <div className="min-w-0 max-w-full">
            <h1 className="break-words text-[26px] font-semibold leading-tight">
              {greeting}，{session?.user.name || "欢迎回来"}
            </h1>
            <p className="mt-2 text-sm text-text-muted">从一个想法开始。</p>
          </div>
        </div>
        <RecentNoteList />
        <RecentMeetings onCreateMeeting={onCreateMeeting} />
      </main>
    </div>
  );
}

/**
 * 会议表单保留在布局切换边界外，避免窗口变化时丢失尚未提交的输入。
 * @returns 首页。
 */
export default function HomePage(): ReactElement {
  const HomeContent = useIsMobile() ? MobileHome : DesktopHome;
  const [meetingOpen, setMeetingOpen] = useState(false);
  return (
    <>
      <HomeContent onCreateMeeting={() => setMeetingOpen(true)} />
      <CreateMeetingModal open={meetingOpen} onClose={() => setMeetingOpen(false)} />
    </>
  );
}
