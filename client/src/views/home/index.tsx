// 首页热更新时重建局部状态，避免动作 Hook 结构调整后继续复用旧状态槽。
// @refresh reset
import { Header } from "@/components/layout/Header";
import RecentMeeting from "@/components/meeting/RecentMeeting";
import { CreateMeetingModal } from "@/components/meeting/create-meeting-modal";
import { useIsMobile } from "@/hooks/useIsMobile";
import { authClient } from "@/lib/auth/auth-client";
import type { ReactElement } from "react";
import MobileHome from "./MobileHome";
import RecentNoteList from "./RecentNoteList";
import { useHomeActions } from "./hooks/useHomeActions";

/**
 * 桌面首页以横向笔记和纵向日程承载内容，工具栏复用真实业务入口。
 * @returns 桌面工作台。
 */
function DesktopHome(): ReactElement {
  const actions = useHomeActions();
  const { data: session } = authClient.useSession();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "上午好" : hour < 18 ? "下午好" : "晚上好";
  return (
    <div className="home-workspace min-h-full bg-surface text-text-primary">
      <Header className="bg-surface/95" />
      <main className="mx-auto max-w-[1120px] space-y-10 px-7 pb-14 pt-5 lg:px-10 lg:pt-10">
        <div data-sidebar-preview-boundary className="pb-1">
          <div className="min-w-0 max-w-full">
            <h1 className="break-words text-[26px] font-semibold leading-tight">{greeting}，{session?.user.name || "欢迎回来"}</h1>
            <p className="mt-2 text-sm text-text-muted">从一个想法开始。</p>
          </div>
        </div>
        <RecentNoteList onCreate={actions.createNote} creating={actions.creating} />
        <RecentMeeting cards showCreateAction={false} onCreateMeeting={() => actions.setMeetingOpen(true)} />
      </main>
      <CreateMeetingModal open={actions.meetingOpen} onClose={() => actions.setMeetingOpen(false)} />
    </div>
  );
}

/**
 * 按设备选择独立交互模型，手机继续使用列表和底部导航。
 * @returns 首页。
 */
export default function Home(): ReactElement {
  const isMobile = useIsMobile();
  return isMobile ? <MobileHome /> : <DesktopHome />;
}
