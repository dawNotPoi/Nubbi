import type { LucideIcon } from "lucide-react";
import { useId, type ReactElement } from "react";
import type { HomeSectionState } from "../../hooks/useHomeController";
import HomeEmptyTile from "../HomeEmptyTile";
import HomeRefreshAlert from "../HomeRefreshAlert";
import HomeSectionHeader from "../HomeSectionHeader";

interface HomeSectionProps {
  title: string;
  to: string;
  icon: LucideIcon;
  state: HomeSectionState<unknown>;
  emptyText: string;
  skeletonCount: number;
  children: ReactElement[];
}

/**
 * 使用去重前的可见数量决定是否保留列表入口，去重后为空时仍可查看全部会议。
 * @param props 标题、图标、分区状态、完整列表路径、骨架数量和列表内容。
 * @returns 带独立加载、重试和空态的手机首页分区。
 */
export default function HomeSection({
  title,
  to,
  icon,
  state,
  emptyText,
  skeletonCount,
  children,
}: HomeSectionProps): ReactElement {
  const titleId = useId();
  const { items, loading, retry, retrying } = state;
  const hasContent = items.length > 0;
  const panel = loading || children.length > 0;
  return (
    <section aria-labelledby={titleId} className="mt-3.5">
      <HomeSectionHeader id={titleId} title={title} href={hasContent ? to : undefined} mobile />
      {loading && (
        <span role="status" className="sr-only">
          正在加载{title}…
        </span>
      )}
      {panel ? (
        <div className="overflow-hidden rounded-panel border border-border-button bg-surface shadow-[var(--shadow-card)]">
          <div className="divide-y divide-border-row">
            <HomeRefreshAlert title={title} retry={retry} retrying={retrying} />
            {loading
              ? Array.from({ length: skeletonCount }, (_, index) => (
                  <div
                    key={index}
                    aria-hidden="true"
                    className="flex h-[60px] items-center gap-3 px-3 motion-safe:animate-pulse"
                  >
                    <span className="size-8 rounded-control bg-skeleton" />
                    <span className="flex flex-1 flex-col gap-1.5">
                      <span className="h-3.5 w-2/3 rounded-compact bg-skeleton" />
                      <span className="h-3 w-2/5 rounded-compact bg-skeleton" />
                    </span>
                  </div>
                ))
              : children}
          </div>
        </div>
      ) : (
        <>
          {hasContent && <HomeRefreshAlert title={title} retry={retry} retrying={retrying} />}
          <HomeEmptyTile
            icon={icon}
            title={title}
            emptyText={emptyText}
            retry={hasContent ? undefined : retry}
            retrying={retrying}
          />
        </>
      )}
    </section>
  );
}
