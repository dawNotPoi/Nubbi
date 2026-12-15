import { NotePathItem } from "@/api/note";
import { normalizeNoteTitle } from "@/lib/note/hierarchy";
import { routes } from "@/utils/routes";
import clsx from "clsx";
import { Fragment, ReactNode, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";

export type NoteBreadcrumbItem = NotePathItem;

type NoteBreadcrumbCurrent = {
  _id: string;
  title: string;
};

type NoteBreadcrumbDisplayItem =
  | {
      type: "note";
      item: NoteBreadcrumbItem | NoteBreadcrumbCurrent;
      current?: boolean;
    }
  | {
      type: "ellipsis";
      key: string;
      hiddenItems: NoteBreadcrumbItem[];
    };

type NoteBreadcrumbProps = {
  ancestors?: NoteBreadcrumbItem[];
  current: NoteBreadcrumbCurrent;
  className?: string;
  renderCollapsed?: (items: NoteBreadcrumbItem[]) => ReactNode;
  onSelect?: (item: NoteBreadcrumbItem) => void;
};

// eslint-disable-next-line react-refresh/only-export-components
export const getNoteBreadcrumbItems = (
  ancestors: NoteBreadcrumbItem[],
  current: NoteBreadcrumbCurrent,
): NoteBreadcrumbDisplayItem[] => {
  if (ancestors.length === 0) {
    return [{ type: "note", item: current, current: true }];
  }

  if (ancestors.length === 1) {
    return [
      { type: "note", item: ancestors[0] },
      { type: "note", item: current, current: true },
    ];
  }

  const root = ancestors[0];
  const parent = ancestors[ancestors.length - 1];
  const hiddenItems = ancestors.slice(1, -1);

  return [
    { type: "note", item: root },
    ...(hiddenItems.length > 0
      ? [{ type: "ellipsis" as const, key: "collapsed", hiddenItems }]
      : []),
    { type: "note", item: parent },
    { type: "note", item: current, current: true },
  ];
};

function BreadcrumbSeparator() {
  return <span aria-hidden="true" className="shrink-0 text-text-subtle">/</span>;
}

export default function NoteBreadcrumb({
  ancestors = [],
  current,
  className,
  renderCollapsed,
  onSelect,
}: NoteBreadcrumbProps) {
  const navigate = useNavigate();
  const displayItems = useMemo(
    () => getNoteBreadcrumbItems(ancestors, current),
    [ancestors, current],
  );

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
      <Link to={routes.noteLib} className="shrink-0 rounded-control px-1.5 py-1 tool-feedback focus-visible:outline-2 focus-visible:outline-focus-ring">
        笔记
      </Link>
      <BreadcrumbSeparator />
      {displayItems.map((displayItem, index) => (
        <Fragment
          key={
            displayItem.type === "note"
              ? displayItem.item._id
              : displayItem.key
          }
        >
          {index > 0 ? <BreadcrumbSeparator /> : null}
          {displayItem.type === "ellipsis" ? (
            <span
              className="shrink-0 rounded-control px-1.5 py-1 text-text-subtle"
              title={displayItem.hiddenItems
                .map((item) => normalizeNoteTitle(item.title))
                .join(" / ")}
            >
              {renderCollapsed?.(displayItem.hiddenItems) ?? "..."}
            </span>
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
