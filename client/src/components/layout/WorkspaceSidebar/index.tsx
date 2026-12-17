import "./style.css";
import { Tooltip } from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { NubbiBrand } from "@/components/brand/NubbiBrand";
import { activeUploadCountAtom } from "@/store/atom/uploadTaskAtom";
import { paletteOpenAtom } from "@/store/atom/appearance";
import { mobileSidebarOpenedAtom, sidebarOpenedAtom } from "@/store/atom/common";
import { routes } from "@/utils/routes";
import clsx from "clsx";
import { useAtomValue, useSetAtom } from "jotai";
import { PanelLeftClose, Pin, FolderClosed, NotebookPen, House, Presentation } from "lucide-react";
import React, { useState } from "react";
import { useLocation } from "react-router-dom";
import { useIsMobile } from "@/hooks/useIsMobile";
import { MenuItemContainer } from "./components/MenuItemContainer";
import NoteDndProvider from "./components/NoteDndProvider";
import { TrashDropTarget } from "./components/TrashDropTarget";
import NoteMenu from "./components/NoteMenu";
import SidebarFrame from "./components/SidebarFrame";
import SidebarAccountMenu from "./components/SidebarAccountMenu";

/**
 * 将品牌、导航和账号入口分置侧栏顶部、中部和底部。
 * @returns 桌面侧栏与现有移动端抽屉容器。
 */
export default function WorkspaceSidebar(): React.ReactElement {
  const activeUploads = useAtomValue(activeUploadCountAtom);
  const paletteOpen = useAtomValue(paletteOpenAtom);
  const setMobileSidebarOpened = useSetAtom(mobileSidebarOpenedAtom);
  const setSidebarOpened = useSetAtom(sidebarOpenedAtom);
  const sidebarOpened = useAtomValue(sidebarOpenedAtom);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [noteMenuOpen, setNoteMenuOpen] = useState(false);
  const isMobile = useIsMobile();
  const location = useLocation();

  React.useEffect(() => {
    setMobileSidebarOpened(false);
  }, [location.pathname, setMobileSidebarOpened]);

  React.useEffect(() => {
    if (!isMobile) return;
    /**
     * 收到退出键时收起现有窄屏侧栏。
     * @param event 文档键盘事件。
     * @returns 无返回值。
     */
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileSidebarOpened(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isMobile, setMobileSidebarOpened]);

  /** 顶部的折叠控件只改变侧栏可见状态，不影响账号菜单业务。 */
  const handleCollapse = (): void => {
    if (isMobile) setMobileSidebarOpened(false);
    else setSidebarOpened((opened) => !opened);
  };

  return (
    <SidebarFrame
      holdOpen={accountMenuOpen || noteMenuOpen || paletteOpen}
      className={clsx(
        "nubbi-sidebar group/sidebar bg-sidebar px-3 pb-[calc(8px+env(safe-area-inset-bottom))] pt-[calc(8px+env(safe-area-inset-top))] text-text-primary md:py-3 md:text-sm",
      )}
    >
      <NoteDndProvider>
        <div className="nubbi-sidebar-body flex h-full min-h-0 flex-col">
          <div className="mb-3 flex min-h-11 items-center justify-between gap-2 px-1.5">
            <NubbiBrand size="sm" />
            <Tooltip content={sidebarOpened ? "收起侧边栏" : "固定侧边栏"}>
              <Button
                pressable
                variant="ghost"
                size="icon"
                className="nubbi-sidebar-tool [&_svg]:size-5"
                aria-label={sidebarOpened ? "收起侧边栏" : "固定侧边栏"}
                onClick={handleCollapse}
              >
                {sidebarOpened ? <PanelLeftClose aria-hidden="true" /> : <Pin aria-hidden="true" />}
              </Button>
            </Tooltip>
          </div>
          <nav aria-label="主导航" className="flex min-h-0 flex-1 flex-col gap-0.5">
            <MenuItemContainer to={routes.home}>
              <House aria-hidden="true" /> <span>首页</span>
            </MenuItemContainer>

            <MenuItemContainer to={routes.noteLib}>
              <NotebookPen aria-hidden="true" />
              <span>笔记</span>
            </MenuItemContainer>
            <MenuItemContainer to={routes.file}>
              <FolderClosed aria-hidden="true" />
              <span>文件</span>
              {activeUploads > 0 && (
                <span className="ml-auto rounded-full bg-[var(--entity-file)] px-1.5 text-2xs font-medium leading-4 text-primary-foreground">
                  {activeUploads > 99 ? "99+" : activeUploads}
                </span>
              )}
            </MenuItemContainer>
            <MenuItemContainer to={routes.meetings}>
              <Presentation aria-hidden="true" />
              <span>会议</span>
            </MenuItemContainer>
            <hr className="my-1.5 shrink-0 border-0 border-t border-border-row" />
            <NoteMenu onMenuOpenChange={setNoteMenuOpen} />
          </nav>
          <div className="shrink-0 pt-2">
            <TrashDropTarget />
            <div className="border-t border-border-row pt-2">
              <SidebarAccountMenu
                menuOpen={accountMenuOpen}
                onMenuOpenChange={setAccountMenuOpen}
              />
            </div>
          </div>
        </div>
      </NoteDndProvider>
    </SidebarFrame>
  );
}
