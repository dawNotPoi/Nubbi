import { cn } from "@/lib/utils";
import { useAtom } from "jotai";
import { ChevronsRight } from "lucide-react";
import type { ReactElement, PropsWithChildren } from "react";
import { useIsMobile } from "@/hooks/useIsMobile";
import { sidebarOpenedAtom } from "@/store/atom/common";

/**
 * 承载工作区页面提供的标题、路径和操作。
 * @param props 页头内容与附加样式。
 * @returns 工作区页头。
 */
export const Header = ({
  className,
  children,
}: PropsWithChildren<{ className?: string }>): ReactElement => {
  const [sidebarOpened, setSidebarOpened] = useAtom(sidebarOpenedAtom);
  const isMobile = useIsMobile();

  return (
    <header
      className={cn(
        "group sticky top-0 z-[var(--z-header)] flex shrink-0 items-center gap-2 overflow-hidden border-b border-transparent bg-canvas/90 px-3 backdrop-blur-md",
        "max-md:h-[var(--mobile-header-height)] max-md:pt-[env(safe-area-inset-top)] md:h-[var(--desktop-header-height)] md:gap-4 md:px-2",
        className,
      )}
    >
      {!isMobile && !sidebarOpened ? (
        <button
          aria-label="展开侧边栏"
          className="flex size-7 shrink-0 items-center justify-center rounded-control text-text-subtle transition-colors duration-150 tool-feedback hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          onClick={() => setSidebarOpened(true)}
          title="展开侧边栏"
          type="button"
        >
          <ChevronsRight size={20} strokeWidth={1.9} />
        </button>
      ) : null}
      <div className="min-w-0 flex-1">{children}</div>
    </header>
  );
};
