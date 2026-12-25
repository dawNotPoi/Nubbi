import clsx from "clsx";
import { ArrowRight, ChevronRight } from "lucide-react";
import type { ReactElement } from "react";
import type { HomeController } from "../../hooks/useHomeController";
import HomeActionIcon from "../HomeActionIcon";
import HomeDropOverlay from "../HomeDropOverlay";

const DESKTOP_HINTS = {
  note: "记录想法、会议纪要或项目文档。",
  meeting: "安排会议并生成邀请链接，可设入会密码。",
  file: "选择或拖拽文件到这里上传，支持多选。",
};
const MOBILE_HINTS = {
  note: "记录想法或文档，随时继续编辑",
  meeting: "创建会议并邀请成员",
  file: "选择文件上传，支持多选",
};

/**
 * 全空时直接在画布提供三个入口，桌面上传卡同时接收原生文件投放。
 * @param props 当前首页的共享操作、投放区及布局。
 * @returns 无外框的快速开始区域。
 */
export default function HomeLaunchpad({
  home,
  mobile = false,
}: {
  home: HomeController;
  mobile?: boolean;
}): ReactElement {
  const Arrow = mobile ? ChevronRight : ArrowRight;
  const hints = mobile ? MOBILE_HINTS : DESKTOP_HINTS;
  return (
    <section aria-labelledby="home-launchpad-title" className="mt-4 max-[360px]:mt-3 md:mt-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 md:mb-3">
        <h2 id="home-launchpad-title" className="text-sm font-semibold md:text-[15.5px]">
          快速开始
        </h2>
        {!mobile && (
          <p className="text-[13px] text-text-muted">新建笔记、创建会议，或把文件拖到这里上传。</p>
        )}
      </div>
      <div className="grid grid-cols-1 gap-2.5 max-[360px]:gap-2 md:gap-3.5 @[720px]/home-main:grid-cols-3">
        {home.actions.map((action) => {
          const target = !mobile && action.kind === "file";
          return (
            <button
              type="button"
              key={action.kind}
              onClick={action.onClick}
              disabled={action.disabled}
              aria-busy={action.busy || undefined}
              aria-haspopup={action.dialog ? "dialog" : undefined}
              className={clsx(
                "group relative flex min-w-0 items-center gap-3 rounded-panel border border-border-button bg-surface text-left shadow-[var(--shadow-card)] disabled:opacity-50",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-border motion-safe:transition-[border-color,box-shadow,translate,scale] motion-safe:duration-150 motion-safe:active:scale-[var(--press-scale-row)]",
                mobile
                  ? "min-h-[66px] px-3 py-2 max-[360px]:min-h-[60px] max-[360px]:gap-2.5 max-[360px]:px-2.5"
                  : "min-h-20 px-5 py-4 enabled:hover:border-border-strong enabled:hover:shadow-[var(--shadow-card-hover)] motion-safe:enabled:hover:-translate-y-0.5 @[720px]/home-main:flex-col @[720px]/home-main:items-start",
              )}
              {...(target ? home.upload.dragProps : {})}
            >
              <HomeActionIcon kind={action.kind} busy={action.busy} tile="large" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold md:text-[15px]">{action.label}</span>
                <span className="block text-xs leading-[18px] text-text-muted md:mt-1 md:text-[13px]">
                  {hints[action.kind]}
                </span>
              </span>
              <Arrow
                aria-hidden="true"
                className="size-4 shrink-0 text-text-muted motion-safe:transition-transform motion-safe:group-enabled:group-hover:translate-x-0.5 @[720px]/home-main:absolute @[720px]/home-main:top-[26px] @[720px]/home-main:right-5"
              />
              {target && home.upload.isDraggingOver && <HomeDropOverlay />}
            </button>
          );
        })}
      </div>
    </section>
  );
}
