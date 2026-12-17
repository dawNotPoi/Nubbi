import type { Note } from "@/api/note";
import { Header } from "@/components/layout/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { mobileBottomNavHiddenAtom } from "@/store/atom/common";
import { sortLibraryNotes } from "@/lib/note/library";
import type { NoteLibraryController } from "../hooks/useNoteLibraryController";
import { useSetAtom } from "jotai";
import {
  ArrowLeft,
  FileText,
  FolderInput,
  ListFilter,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactElement } from "react";
import clsx from "clsx";
import { MobileNoteFilterSheet } from "./MobileNoteFilterSheet";
import { MobileNoteRow } from "./MobileNoteRow";

type MobileNoteLibraryProps = {
  library: NoteLibraryController;
  tagManager: ReactElement;
};

const HEADER_ACTION_CLASS =
  "grid size-11 shrink-0 place-items-center rounded-control text-text-subtle transition-colors tool-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring [&>svg]:size-5";

/**
 * 保留独立选择模式，沿用笔记库的查询与写入逻辑。
 * @param props 笔记库控制器和标签管理入口。
 * @returns 原有独立笔记视图。
 */
export function MobileNoteLibrary({ library, tagManager }: MobileNoteLibraryProps): ReactElement {
  const { actions, directory, filters, move, selection } = library;
  const { filterText, statusFilter, publishedFilter, tagsFilter, sortMode } = filters.values;
  const [searchOpen, setSearchOpen] = useState(false);
  const [tab, setTab] = useState<"recent" | "directory">("recent");
  const [filterOpen, setFilterOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const setBottomNavHidden = useSetAtom(mobileBottomNavHiddenAtom);
  const searchMode = searchOpen || Boolean(filterText);

  useEffect(() => {
    setBottomNavHidden(searchMode || selecting);
    return () => setBottomNavHidden(false);
  }, [searchMode, selecting, setBottomNavHidden]);

  if (selecting && selection.selectedNotes.length === 0) setSelecting(false);

  const recentNotes = useMemo(() => {
    const filtered = library.recentNotes.filter((note) => {
      if (statusFilter !== "all" && note.status !== statusFilter) return false;
      if (publishedFilter === "published" && !note.published) return false;
      if (publishedFilter === "unpublished" && note.published) return false;
      if (tagsFilter.length > 0 && !tagsFilter.some((tag) => note.tags.includes(tag))) {
        return false;
      }
      return true;
    });
    return sortLibraryNotes(filtered, sortMode);
  }, [publishedFilter, library.recentNotes, sortMode, statusFilter, tagsFilter]);

  const activeFilterCount =
    Number(statusFilter !== "all") +
    Number(publishedFilter !== "all") +
    Number(tagsFilter.length > 0) +
    Number(sortMode !== "updated-desc");

  /** 从当前笔记进入选择模式，保留之前已勾选的笔记。 */
  const enterSelection = (note: Note): void => {
    setSelecting(true);
    if (!selection.selectedIds.has(note._id)) selection.toggleSelected(true, note._id);
  };

  /** 主动退出时同步撤销所有勾选。 */
  const leaveSelection = (): void => {
    setSelecting(false);
    selection.clearSelection();
  };

  /** 定位时退出搜索并切换到展开后的目录。 */
  const revealFromSearch = (note: Note): void => {
    directory.revealInTree(note._id);
    setSearchOpen(false);
    setTab("directory");
  };

  /** 最近、搜索和目录共用笔记行，层级信息由所在视图提供。 */
  const renderRow = (
    note: Note,
    options: {
      depth?: number;
      expanded?: boolean;
      canExpand?: boolean;
      pathLabel?: string;
      allowReveal?: boolean;
    } = {},
  ): ReactElement => (
    <MobileNoteRow
      key={note._id}
      note={note}
      depth={options.depth}
      expanded={options.expanded}
      canExpand={options.canExpand}
      pathLabel={options.pathLabel}
      selecting={selecting}
      selected={selection.selectedIds.has(note._id)}
      onDelete={(target) => actions.confirmRecycle([target])}
      onEnterSelection={enterSelection}
      onMove={(target) => move.open([target])}
      onOpen={actions.openNote}
      onRename={actions.renameNote}
      onReveal={options.allowReveal ? revealFromSearch : undefined}
      onToggleExpand={directory.toggleExpanded}
      onToggleSelection={(target, selected) => selection.toggleSelected(selected, target._id)}
    />
  );

  if (selecting) {
    return (
      <div className="min-h-full bg-surface">
        <Header className="border-b border-border-row bg-surface/96">
          <div className="flex h-full items-center justify-between">
            <button
              className="min-h-11 rounded-control px-2 text-[15px] text-text-muted tool-feedback focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              onClick={leaveSelection}
              type="button"
            >
              取消
            </button>
            <div className="text-[15px] font-medium text-text-primary">
              已选择 {selection.selectedNotes.length} 项
            </div>
            <div className="w-[52px]" aria-hidden="true" />
          </div>
        </Header>

        <ul className="px-3">
          {(tab === "recent" ? recentNotes : directory.rows.map((row) => row.note)).map((note) =>
            renderRow(note),
          )}
        </ul>

        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border-row bg-surface/98 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-2 backdrop-blur-lg">
          <div className="mx-auto grid max-w-sm grid-cols-2 gap-2">
            <Button
              className="h-11 rounded-control"
              disabled={selection.selectedNotes.length === 0}
              icon={<FolderInput />}
              variant="outline"
              onClick={() => {
                setSelecting(false);
                move.open(selection.selectedNotes);
              }}
            >
              移动
            </Button>
            <Button
              className="h-11 rounded-control text-[var(--danger-text)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger-text)]"
              disabled={selection.selectedNotes.length === 0}
              icon={<Trash2 />}
              variant="ghost"
              onClick={() => {
                setSelecting(false);
                actions.confirmRecycle(selection.selectedNotes);
              }}
            >
              删除
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (searchMode) {
    return (
      <div className="min-h-full bg-surface">
        <Header className="border-b border-border-row bg-surface/98">
          <div className="flex h-full items-center gap-1.5">
            <button
              aria-label="退出搜索"
              className={HEADER_ACTION_CLASS}
              onClick={() => {
                filters.update({ filterText: "" });
                setSearchOpen(false);
              }}
              type="button"
            >
              <ArrowLeft />
            </button>
            <div className="relative min-w-0 flex-1">
              <Input
                autoFocus
                aria-label="搜索笔记"
                className="h-10 rounded-control border-transparent bg-bg-hover px-3 pl-3 pr-10 text-[16px] focus-visible:bg-surface"
                placeholder="搜索笔记"
                value={filterText}
                onChange={(event) => filters.update({ filterText: event.target.value })}
              />
              {filterText ? (
                <button
                  aria-label="清除搜索"
                  className="absolute right-0 top-0 grid size-10 place-items-center rounded-control text-text-subtle tool-feedback"
                  onClick={() => filters.update({ filterText: "" })}
                  type="button"
                >
                  <X className="size-[18px]" />
                </button>
              ) : null}
            </div>
          </div>
        </Header>

        <main className="px-3 py-2">
          <div className="px-2 py-2 text-[12px] font-medium text-text-muted">
            {filterText ? `搜索结果 · ${directory.rows.length}` : "输入关键词搜索全部笔记"}
          </div>
          {filterText && directory.rows.length > 0 ? (
            <ul>
              {directory.rows.map((row) =>
                renderRow(row.note, { pathLabel: row.pathLabel, allowReveal: true }),
              )}
            </ul>
          ) : filterText ? (
            <div className="py-20 text-center text-[14px] text-text-muted">没有匹配的笔记</div>
          ) : null}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-surface text-text-primary">
      <Header className="border-b border-border-row bg-surface/98">
        <div className="flex h-full items-center gap-1">
          <h1 className="min-w-0 flex-1 truncate text-[20px] font-semibold leading-7">笔记</h1>
          {tagManager}
          <button
            aria-label="搜索笔记"
            className={HEADER_ACTION_CLASS}
            onClick={() => setSearchOpen(true)}
            type="button"
          >
            <Search />
          </button>
          <button
            aria-label="筛选与排序"
            className={clsx(HEADER_ACTION_CLASS, "relative")}
            onClick={() => setFilterOpen(true)}
            type="button"
          >
            <ListFilter />
            {activeFilterCount > 0 ? (
              <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-[var(--brand)] px-1 text-[9px] font-semibold leading-4 text-white">
                {activeFilterCount}
              </span>
            ) : null}
          </button>
          <button
            aria-label="新建笔记"
            className={clsx(HEADER_ACTION_CLASS, "text-[var(--brand)]")}
            disabled={!library.owner}
            onClick={() => void actions.createAndOpen()}
            type="button"
          >
            <Plus />
          </button>
        </div>
      </Header>

      <main className="px-3 pb-4 pt-2">
        <div className="mb-2 grid grid-cols-2 rounded-control bg-bg-hover p-1">
          {(["recent", "directory"] as const).map((value) => (
            <button
              key={value}
              aria-pressed={tab === value}
              className={clsx(
                "tool-feedback min-h-11 rounded-compact text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                tab === value
                  ? "bg-surface font-medium text-text-primary shadow-sm"
                  : "font-normal text-text-muted",
              )}
              onClick={() => setTab(value)}
              type="button"
            >
              {value === "recent" ? "最近" : "目录"}
            </button>
          ))}
        </div>

        {directory.isLoading || !library.owner ? (
          <div className="space-y-1 py-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="flex min-h-[68px] items-center gap-3 border-b border-border-row px-2"
              >
                <div className="size-9 animate-pulse rounded-control bg-[var(--entity-note-soft)]" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/2 animate-pulse rounded-compact bg-bg-hover" />
                  <div className="h-3 w-1/3 animate-pulse rounded-compact bg-bg-hover" />
                </div>
              </div>
            ))}
          </div>
        ) : directory.isError ? (
          <div className="grid min-h-[260px] place-items-center text-center">
            <div>
              <p className="text-[14px] text-text-muted">笔记加载失败</p>
              <Button
                className="mt-3 h-10 rounded-control"
                variant="outline"
                onClick={() => void directory.refetch()}
              >
                重试
              </Button>
            </div>
          </div>
        ) : tab === "recent" ? (
          recentNotes.length > 0 ? (
            <ul>{recentNotes.map((note) => renderRow(note))}</ul>
          ) : (
            <div className="grid min-h-[260px] place-items-center text-center">
              <div className="flex flex-col items-center">
                <span className="grid size-12 place-items-center rounded-control bg-[var(--entity-note-soft)] text-[var(--entity-note)]">
                  <FileText className="size-6" />
                </span>
                <p className="mt-3 text-[14px] text-text-muted">
                  {filters.hasFilters ? "没有符合筛选条件的最近笔记" : "暂无最近笔记"}
                </p>
              </div>
            </div>
          )
        ) : directory.rows.length > 0 ? (
          <ul>
            {directory.rows.map((row) =>
              renderRow(row.note, {
                depth: row.depth,
                expanded: row.expanded,
                canExpand: row.hasChildren,
              }),
            )}
          </ul>
        ) : (
          <div className="grid min-h-[260px] place-items-center text-center">
            <div className="flex flex-col items-center">
              <span className="grid size-12 place-items-center rounded-control bg-[var(--entity-note-soft)] text-[var(--entity-note)]">
                <FileText className="size-6" />
              </span>
              <p className="mt-3 text-[14px] text-text-muted">
                {filters.hasFilters ? "没有符合筛选条件的笔记" : "暂无笔记"}
              </p>
            </div>
          </div>
        )}
      </main>

      <MobileNoteFilterSheet
        availableTags={filters.availableTags}
        open={filterOpen}
        publishedFilter={publishedFilter}
        sortMode={sortMode}
        statusFilter={statusFilter}
        tagsFilter={tagsFilter}
        onOpenChange={setFilterOpen}
        onPublishedFilterChange={(publishedFilter) => filters.update({ publishedFilter })}
        onSortModeChange={(sortMode) => filters.update({ sortMode })}
        onStatusFilterChange={(statusFilter) => filters.update({ statusFilter })}
        onTagsFilterChange={(tagsFilter) => filters.update({ tagsFilter })}
      />
    </div>
  );
}
