import type { MobilePrimaryRoute } from "@/lib/routing/mobile-routes";
import { activeUploadCountAtom } from "@/store/atom/uploadTaskAtom";
import { routes } from "@/utils/routes";
import clsx from "clsx";
import { useAtomValue } from "jotai";
import { Ellipsis, FileText, Folder, House } from "lucide-react";
import { useState, type ReactElement, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import MobileMoreSheet from "./MobileMoreSheet";

type NavItemProps = {
  active: boolean;
  opensSheet?: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
};

/**
 * 呈现一级导航入口，保持触控热区与图标视觉尺寸分离。
 * @param props 当前状态、图标与导航动作。
 * @returns 可访问的导航按钮。
 */
function NavItem({ active, opensSheet, icon, label, onClick }: NavItemProps): ReactElement {
  return (
    <button
      aria-current={active && !opensSheet ? "page" : undefined}
      aria-expanded={opensSheet ? active : undefined}
      aria-haspopup={opensSheet ? "dialog" : undefined}
      className={clsx(
        "group flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-control p-1 text-xs hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
        active ? "font-medium text-text-primary" : "font-normal text-text-muted",
      )}
      onClick={onClick}
      type="button"
    >
      <span
        className={clsx(
          "grid h-7 w-14 max-w-full place-items-center rounded-full motion-safe:transition-[background-color,scale] motion-safe:duration-100 motion-safe:group-active:scale-[var(--press-scale-icon)] [&_svg]:size-[21px]",
          active ? "bg-bg-selected group-hover:bg-bg-selected-hover" : "group-hover:bg-bg-hover",
        )}
      >
        {icon}
      </span>
      <span className="max-w-full truncate leading-4">{label}</span>
    </button>
  );
}

/**
 * @param props 应用壳判定可见的一级路由。
 * @returns 带当前选中态的移动端主导航和更多面板。
 */
export default function MobileNavigation({
  activeRoute,
}: {
  activeRoute: MobilePrimaryRoute;
}): ReactElement {
  const navigate = useNavigate();
  const activeUploads = useAtomValue(activeUploadCountAtom);
  const [moreOpen, setMoreOpen] = useState(false);

  /** 保留当前目录、筛选和历史记录，只滚动工作区主视图。 */
  const selectRoute = (route: MobilePrimaryRoute, path: string): void => {
    if (activeRoute !== route) {
      navigate(path);
      return;
    }
    document.querySelector("main")?.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };

  return (
    <>
      <nav
        aria-label="移动端主导航"
        className="fixed inset-x-0 bottom-0 z-[var(--z-mobile-nav)] flex h-[var(--mobile-nav-height)] items-start border-t border-border-row bg-surface px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 md:hidden"
      >
        <NavItem
          active={!moreOpen && activeRoute === "home"}
          icon={<House aria-hidden="true" />}
          label="首页"
          onClick={() => selectRoute("home", routes.home)}
        />
        <NavItem
          active={!moreOpen && activeRoute === "notes"}
          icon={<FileText aria-hidden="true" />}
          label="笔记"
          onClick={() => selectRoute("notes", routes.noteLib)}
        />
        <NavItem
          active={!moreOpen && activeRoute === "files"}
          icon={
            <span className="relative grid size-[21px] place-items-center">
              <Folder aria-hidden="true" />
              {activeUploads > 0 ? (
                <>
                  <span className="sr-only">{activeUploads} 个上传任务未完成</span>
                  <span
                    aria-hidden="true"
                    className="absolute -right-2 -top-1 grid min-w-4 place-items-center rounded-full bg-[var(--entity-file)] px-1 text-2xs font-medium leading-4 text-primary-foreground"
                  >
                    {activeUploads > 9 ? "9+" : activeUploads}
                  </span>
                </>
              ) : null}
            </span>
          }
          label="文件"
          onClick={() => selectRoute("files", routes.file)}
        />
        <NavItem
          active={moreOpen}
          opensSheet
          icon={<Ellipsis aria-hidden="true" />}
          label="更多"
          onClick={() => setMoreOpen(true)}
        />
      </nav>
      <MobileMoreSheet open={moreOpen} onOpenChange={setMoreOpen} />
    </>
  );
}
