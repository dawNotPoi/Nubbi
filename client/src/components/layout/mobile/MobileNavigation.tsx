import type { MobilePrimaryRoute } from "@/lib/routing/mobile-routes";
import { activeUploadCountAtom } from "@/store/atom/uploadTaskAtom";
import { routes } from "@/utils/routes";
import clsx from "clsx";
import { useAtomValue } from "jotai";
import { FileText, Folder, House, LayoutGrid, type LucideIcon } from "lucide-react";
import { useId, useState, type ReactElement } from "react";
import { useNavigate } from "react-router-dom";
import MobileMoreSheet from "./MobileMoreSheet";

type NavItemProps = {
  active: boolean;
  opensSheet?: boolean;
  icon: LucideIcon;
  gradientId: string;
  activeUploads?: number;
  label: string;
  onClick: () => void;
};

/**
 * 呈现悬浮纯晶磨砂底栏内的一级导航项，激活态使用与品牌极光章同源的蓝青绿渐变图标。
 * @param props 当前激活状态、图标、共享渐变标识与导航动作。
 * @returns 位于滑动晶滑块上方的可访问导航按钮。
 */
function NavItem({
  active,
  opensSheet,
  icon: Icon,
  gradientId,
  activeUploads = 0,
  label,
  onClick,
}: NavItemProps): ReactElement {
  return (
    <button
      aria-current={active && !opensSheet ? "page" : undefined}
      aria-expanded={opensSheet ? active : undefined}
      aria-haspopup={opensSheet ? "dialog" : undefined}
      className={clsx(
        "group relative z-10 flex h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[10.5px] leading-[14px] tracking-[0.01em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring",
        active ? "font-semibold text-text-primary" : "font-medium text-text-subtle hover:text-text-primary",
      )}
      onClick={onClick}
      type="button"
    >
      <span className="relative grid size-[20px] place-items-center motion-safe:transition-[scale] motion-safe:duration-100 motion-safe:group-active:scale-[var(--press-scale-icon)]">
        <Icon
          aria-hidden="true"
          className="size-[19px]"
          strokeWidth={active ? 2 : 1.75}
          stroke={active ? `url(#${gradientId})` : "currentColor"}
          fill={active ? `url(#${gradientId})` : "none"}
          fillOpacity={active ? 0.2 : 0}
        />
        {activeUploads > 0 && (
          <>
            <span className="sr-only">{activeUploads} 个上传任务未完成</span>
            <span
              aria-hidden="true"
              className="absolute -right-2 -top-1 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-2xs font-medium leading-4 text-primary-foreground"
            >
              {activeUploads > 9 ? "9+" : activeUploads}
            </span>
          </>
        )}
      </span>
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}

/**
 * 渲染移动端悬浮纯晶磨砂主导航与「更多」抽屉，滑块按当前激活项平滑滑动。
 * @param props 应用壳判定可见的一级路由。
 * @returns 带当前选中态的一体纯晶滑块底栏与更多面板。
 */
export default function MobileNavigation({
  activeRoute,
}: {
  activeRoute: MobilePrimaryRoute;
}): ReactElement {
  const navigate = useNavigate();
  const activeUploads = useAtomValue(activeUploadCountAtom);
  const [moreOpen, setMoreOpen] = useState(false);
  const gradientId = useId();

  const activeIndex = moreOpen
    ? 3
    : activeRoute === "home"
      ? 0
      : activeRoute === "notes"
        ? 1
        : 2;

  /**
   * 重复点按当前标签只滚动主视图，保留目录、筛选和历史记录。
   * @param route 选中的一级模块。
   * @param path 模块的目标路径。
   * @returns 无返回值。
   */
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
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[var(--z-mobile-nav)] px-3.5 pb-[calc(12px+env(safe-area-inset-bottom))] pt-5 md:hidden"
        style={{ backgroundImage: "var(--mobile-dock-veil)" }}
      >
        {/* 共享极光渐变供激活态图标描边与微填复用，使用 userSpaceOnUse 确保水平细线正常着色。 */}
        <svg aria-hidden="true" className="pointer-events-none absolute size-0 overflow-hidden">
          <defs>
            <linearGradient
              id={gradientId}
              x1="2"
              y1="2"
              x2="22"
              y2="22"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#2563EB" />
              <stop offset="52%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>
        </svg>

        <nav
          aria-label="移动端主导航"
          className="pointer-events-auto relative mx-auto grid h-14 max-w-[400px] grid-cols-4 items-center rounded-full border p-1 backdrop-blur-[24px] backdrop-saturate-[210%]"
          style={{
            background: "var(--mobile-dock-bg)",
            borderColor: "var(--mobile-dock-border)",
            boxShadow: "var(--mobile-dock-shadow)",
          }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1 left-1 w-[calc((100%-8px)/4)] rounded-full motion-safe:transition-transform motion-safe:duration-[280ms] motion-safe:ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{
              background: "var(--mobile-dock-thumb-bg)",
              boxShadow: "var(--mobile-dock-thumb-shadow)",
              transform: `translateX(${activeIndex * 100}%)`,
            }}
          />

          <NavItem
            active={activeIndex === 0}
            icon={House}
            gradientId={gradientId}
            label="首页"
            onClick={() => selectRoute("home", routes.home)}
          />
          <NavItem
            active={activeIndex === 1}
            icon={FileText}
            gradientId={gradientId}
            label="笔记"
            onClick={() => selectRoute("notes", routes.noteLib)}
          />
          <NavItem
            active={activeIndex === 2}
            icon={Folder}
            gradientId={gradientId}
            activeUploads={activeUploads}
            label="文件"
            onClick={() => selectRoute("files", routes.file)}
          />
          <NavItem
            active={activeIndex === 3}
            opensSheet
            icon={LayoutGrid}
            gradientId={gradientId}
            label="更多"
            onClick={() => setMoreOpen(true)}
          />
        </nav>
      </div>
      <MobileMoreSheet open={moreOpen} onOpenChange={setMoreOpen} />
    </>
  );
}
