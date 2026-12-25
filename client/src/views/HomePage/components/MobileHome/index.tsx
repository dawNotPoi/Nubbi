import { NubbiBrand } from "@/components/brand/NubbiBrand";
import { Header } from "@/components/layout/Header";
import MobileHeaderActionButton from "@/components/layout/mobile/MobileHeaderActionButton";
import { routes } from "@/utils/routes";
import { CalendarDays, Search, SquarePen, Upload } from "lucide-react";
import type { ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import type { HomeController } from "../../hooks/useHomeController";
import HomeGreeting from "../HomeGreeting";
import HomeLaunchpad from "../HomeLaunchpad";
import HomeSection from "./HomeSection";
import MeetingRow from "./MeetingRow";
import MobileQuickActions from "./MobileQuickActions";
import OngoingBanner from "./OngoingBanner";
import RecentFileRow from "./RecentFileRow";
import RecentNoteRow from "./RecentNoteRow";

/**
 * 手机只置顶最早开始的一场，剩余会议按原议程顺序展示。
 * @param props 首页共享控制器。
 * @returns 不重复入口或会议的手机工作台。
 */
export default function MobileHome({ home }: { home: HomeController }): ReactElement {
  const navigate = useNavigate();
  const { phase, notes, meetings, files } = home;
  const promoted = meetings.items.find((item) => item.ongoing)?.meeting;
  const remaining = meetings.items.filter(({ meeting }) => meeting._id !== promoted?._id);

  return (
    <div className="home-workspace home-stage min-h-full bg-canvas text-text-primary">
      <Header className="border-border-row bg-surface backdrop-blur-none">
        <div className="flex items-center">
          <NubbiBrand size="sm" className="mr-auto" />
          <MobileHeaderActionButton
            label="搜索笔记"
            icon={Search}
            onClick={() =>
              void navigate(routes.noteLib, {
                state: { openSearch: true, mobileReturnTo: routes.home },
              })
            }
          />
        </div>
      </Header>
      <div className="px-4 pt-4 pb-5 max-[360px]:px-3.5 max-[360px]:pt-3">
        <HomeGreeting greeting={home.greeting} now={home.now} />
        {phase === "launchpad" ? (
          <HomeLaunchpad home={home} mobile />
        ) : (
          <>
            {promoted && <OngoingBanner meeting={promoted} />}
            {phase === "active" && <MobileQuickActions actions={home.actions} />}
            <HomeSection
              title="最近笔记"
              to={routes.noteLib}
              state={notes}
              icon={SquarePen}
              emptyText="暂无最近笔记"
              skeletonCount={3}
            >
              {notes.items.map((note) => (
                <RecentNoteRow key={note._id} note={note} owner={home.owner} />
              ))}
            </HomeSection>
            <HomeSection
              title="近期会议"
              to={routes.meetings}
              state={meetings}
              icon={CalendarDays}
              emptyText={promoted ? "暂无其他会议" : "近期暂无会议"}
              skeletonCount={2}
            >
              {remaining.map((item) => (
                <MeetingRow key={item.meeting._id} item={item} now={home.now} />
              ))}
            </HomeSection>
            <HomeSection
              title="最近文件"
              to={routes.file}
              state={files}
              icon={Upload}
              emptyText="暂无最近文件"
              skeletonCount={3}
            >
              {files.items.slice(0, 4).map((file) => (
                <RecentFileRow key={file._id} file={file} />
              ))}
            </HomeSection>
          </>
        )}
      </div>
    </div>
  );
}
