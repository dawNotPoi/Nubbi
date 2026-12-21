import type { NotePathItem as NoteBreadcrumbItem } from "@shared/contracts/note";
import { getNoteBreadcrumbItems, type NoteBreadcrumbCurrent } from "@/lib/note/breadcrumb";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { routes } from "@/utils/routes";
import clsx from "clsx";
import { Ellipsis } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { type ReactElement, Fragment, ReactNode, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";

type NoteBreadcrumbProps = {
  ancestors?: NoteBreadcrumbItem[];
  current: NoteBreadcrumbCurrent;
  className?: string;
  renderCollapsed?: (items: NoteBreadcrumbItem[]) => ReactNode;
  onSelect?: (item: NoteBreadcrumbItem) => void;
};

/** 路径分隔符仅用于视觉分组。 */
function BreadcrumbSeparator(): ReactElement {
  return (
    <span aria-hidden="true" className="shrink-0 text-text-subtle">
      /
    </span>
  );
}

/**
 * 显示笔记的祖先路径与当前标题，允许宿主定制折叠和跳转。
 * @param props 祖先列表、当前笔记和导航回调。
 * @returns 笔记路径导航。
 */
export default function NoteBreadcrumb({
  ancestors = [],
  current,
  className,
  renderCollapsed,
  onSelect,
}: NoteBreadcrumbProps): ReactElement {
  const navigate = useNavigate();
  const displayItems = useMemo(
    () => getNoteBreadcrumbItems(ancestors, current),
    [ancestors, current],
  );

  /**
   * 跳过当前笔记，只让可跳转的祖先触发导航。
   * @param item 用户选中的路径节点。
   * @returns 无返回值。
   */
  const selectItem = (item: NoteBreadcrumbItem | NoteBreadcrumbCurrent) => {
    if (item._id === current._id) return;

    onSelect?.(item);
    navigate(routes.note(item._id));
  };

  return (
    <nav
      aria-label="笔记路径"
      className={clsx(
        "flex min-w-0 flex-1 items-center gap-1 overflow-hidden text-[13px] text-text-muted",
        className,
      )}
    >
      <Link
        to={routes.noteLib}
        className="shrink-0 rounded-control px-1.5 py-1 tool-feedback focus-visible:outline-2 focus-visible:outline-focus-ring"
      >
        笔记
      </Link>
      <BreadcrumbSeparator />
      {displayItems.map((displayItem, index) => (
        <Fragment key={displayItem.type === "note" ? displayItem.item._id : displayItem.key}>
          {index > 0 ? <BreadcrumbSeparator /> : null}
          {displayItem.type === "ellipsis" ? (
            (renderCollapsed?.(displayItem.hiddenItems) ?? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="查看上级笔记"
                      title="查看上级笔记"
                    >
                      <Ellipsis />
                    </Button>
                  }
                />
                <DropdownMenuContent
                  align="start"
                  className="max-h-[50vh] max-w-72 overflow-y-auto"
                >
                  {displayItem.hiddenItems.map((item) => (
                    <DropdownMenuItem key={item._id} onClick={() => selectItem(item)}>
                      <span className="truncate" title={normalizeNoteTitle(item.title)}>
                        {normalizeNoteTitle(item.title)}
                      </span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ))
          ) : displayItem.current ? (
            <span
              aria-current="page"
              className="min-w-0 truncate rounded-control px-1.5 py-1 text-text-primary"
              title={normalizeNoteTitle(displayItem.item.title)}
            >
              {normalizeNoteTitle(displayItem.item.title)}
            </span>
          ) : (
            <button
              className="max-w-[160px] shrink min-w-0 truncate rounded-control px-1.5 py-1 text-left transition-colors tool-feedback hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              onClick={() => {
                selectItem(displayItem.item);
              }}
              title={normalizeNoteTitle(displayItem.item.title)}
              type="button"
            >
              {normalizeNoteTitle(displayItem.item.title)}
            </button>
          )}
        </Fragment>
      ))}
    </nav>
  );
}
