import WorkspacePageShell from "@/components/layout/workspace/WorkspacePageShell";
import { Button } from "@/components/ui/button";
import clsx from "clsx";
import type { ReactElement } from "react";
import type { HomeController } from "../../hooks/useHomeController";
import HomeActionIcon from "../HomeActionIcon";
import HomeGreeting from "../HomeGreeting";
import HomeLaunchpad from "../HomeLaunchpad";
import RecentFiles from "../RecentFiles";
import RecentMeetings from "../RecentMeetings";
import RecentNoteList from "../RecentNoteList";

/**
 * @param props 常驻控制器提供的首页数据与动作。
 * @returns 桌面问候、快速开始或按内容宽度排列的工作台。
 */
export default function DesktopHome({ home }: { home: HomeController }): ReactElement {
  const { phase, actions, notes, meetings, files, upload } = home;
  return (
    <WorkspacePageShell
      className="home-workspace"
      contentClassName={clsx("home-stage", phase === "launchpad" && "home-stage--launchpad")}
    >
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <HomeGreeting greeting={home.greeting} now={home.now} />
        {phase === "active" && (
          <div role="group" aria-label="快捷操作" className="flex flex-wrap items-center gap-2">
            {actions.map((action) => (
              <Button
                key={action.kind}
                variant={action.kind === "note" ? "primary" : "outline"}
                size="lg"
                className="gap-1.5 px-3 text-[13px] pointer-coarse:min-h-11"
                icon={<HomeActionIcon kind={action.kind} />}
                aria-haspopup={action.dialog ? "dialog" : undefined}
                disabled={action.disabled}
                loading={action.busy}
                onClick={action.onClick}
              >
                {action.label}
              </Button>
            ))}
          </div>
        )}
      </div>
      {phase === "launchpad" ? (
        <HomeLaunchpad home={home} />
      ) : (
        <div className="mt-[22px] space-y-[26px]">
          <RecentNoteList notes={notes} owner={home.owner} avatar={home.avatar} />
          <div className="grid grid-cols-1 items-stretch gap-[22px] @[880px]/home-main:grid-cols-[minmax(0,1.10fr)_minmax(0,0.90fr)]">
            <RecentMeetings meetings={meetings} now={home.now} />
            <RecentFiles files={files} dropZone={upload} />
          </div>
        </div>
      )}
    </WorkspacePageShell>
  );
}
