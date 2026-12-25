import type { Note } from "@/api/note";
import { Header } from "@/components/layout/Header";
import MobileBatchActionBar from "@/components/layout/mobile/MobileBatchActionBar";
import MobileHeaderActionButton from "@/components/layout/mobile/MobileHeaderActionButton";
import MobileListState from "@/components/layout/mobile/MobileListState";
import MobileSearchHeader from "@/components/layout/mobile/MobileSearchHeader";
import MobileSelectionHeader from "@/components/layout/mobile/MobileSelectionHeader";
import { useMobileListMode } from "@/components/layout/mobile/useMobileListMode";
import { Button } from "@/components/ui/button";
import { filterLibraryNotes, sortLibraryNotes } from "@/lib/note/library";
import { routes } from "@/utils/routes";
import clsx from "clsx";
import { FileText, FolderInput, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type ReactElement } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { NoteLibraryController } from "../../hooks/useNoteLibraryController";
import { MobileNoteFilterSheet } from "./MobileNoteFilterSheet";
import { MobileNoteRow } from "./MobileNoteRow";

type MobileNoteLibraryProps = {
  library: NoteLibraryController;
  tagManager: ReactElement;
};

/**
 * 保留独立选择模式，沿用笔记库的查询与写入逻辑。
 * @param props 笔记库控制器和标签管理入口。
 * @returns 保留最近、目录和搜索来源的手机笔记库。
 */
export default function MobileNoteLibrary({
  library,
  tagManager,
}: MobileNoteLibraryProps): ReactElement {
  const { actions, directory, filters, move, selection } = library;
  const { filterText, publishedFilter } = filters.values;
  const location = useLocation();
  const navigate = useNavigate();
  const routeState: { openSearch?: boolean; mobileReturnTo?: string } | null = location.state;
  const [tab, setTab] = useState<"recent" | "directory">(
    publishedFilter === "all" ? "recent" : "directory",
  );
  const list = useMobileListMode({
    initialSearch: routeState?.openSearch === true || Boolean(filterText),
    selectedCount: selection.selectedNotes.length,
  });

  // 首页只请求本次进入搜索。保留当前地址与其他路由状态，刷新或回退时不再重复聚焦。
  useEffect(() => {
    if (routeState?.openSearch !== true) return;
    const state = { ...routeState };
    delete state.openSearch;
    const { pathname, search, hash } = location;
    void navigate({ pathname, search, hash }, { replace: true, state });
  }, [location, navigate, routeState]);

  // 最近列表与目录的可见集合不同。搜索时始终使用匹配行，不沿用进入搜索前的页签。
  const showingRecent = list.source === "browse" && tab === "recent";
  const recentNotes = useMemo(() => {
    if (!showingRecent) return [];
    const filtered = filterLibraryNotes(library.recentNotes, filters.values);
    return sortLibraryNotes(filtered, filters.values.sortMode);
  }, [filters.values, library.recentNotes, showingRecent]);
  const visibleIds = useMemo(
    () =>
      showingRecent
        ? recentNotes.map((note) => note._id)
        : directory.rows.map(({ note }) => note._id),
    [directory.rows, recentNotes, showingRecent],
  );

  /**
   * 长按或菜单多选沿用目录的子树勾选规则。
   * @param note 发起多选的笔记。
   * @returns 无返回值。
   */
  const enterSelection = (note: Note): void => {
    list.enterSelection();
    if (!selection.selectedIds.has(note._id)) selection.toggleSelected(true, note._id);
  };

  /**
   * 主动取消时清空勾选，打开移动和删除确认时则保留原有目标。
   * @returns 无返回值。
   */
  const cancelSelection = (): void => {
    list.exitSelection();
    selection.clearSelection();
  };

  /**
   * 搜索定位时由目录控制器清除筛选并展开祖先。
   * @param note 要在目录内定位的笔记。
   * @returns 无返回值。
   */
  const revealFromSearch = (note: Note): void => {
    directory.revealInTree(note._id);
    list.exitSearch();
    setTab("directory");
  };

  /**
   * @param note 当前笔记。
   * @param options 所在列表的层级、路径和定位能力。
   * @returns 与现有业务操作绑定的笔记行。
   */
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
      selecting={list.mode === "selection"}
      selected={selection.selectedIds.has(note._id)}
      onDelete={(target) => actions.confirmRecycle([target], visibleIds)}
      onEnterSelection={enterSelection}
      onMove={(target) => move.open([target])}
      onOpen={actions.openNote}
      onRename={actions.renameNote}
      onReveal={options.allowReveal ? revealFromSearch : undefined}
      onToggleExpand={directory.toggleExpanded}
      onToggleSelection={(target, selected) => selection.toggleSelected(selected, target._id)}
    />
  );

  /**
   * 按进入选择模式前的列表取行，避免在搜索结果里长按后跳回最近笔记。
   * @returns 当前列表内容或对应状态，未输入关键词时只显示搜索框。
   */
  function renderNotes(): ReactElement | null {
    if (directory.isLoading || !library.owner) {
      return <MobileListState status="loading" message="正在加载笔记" />;
    }
    if (directory.isError) {
      return (
        <MobileListState
          status="error"
          message="笔记加载失败"
          onRetry={() => void directory.refetch()}
        />
      );
    }
    if (list.source === "search" && !filterText.trim()) return null;
    if (!showingRecent && directory.viewMode === "search") {
      if (!directory.rows.length) {
        return <MobileListState status="empty" message="未找到匹配结果" />;
      }
      return (
        <ul>
          {directory.rows.map(({ note, pathLabel }) =>
            renderRow(note, { pathLabel, allowReveal: true }),
          )}
        </ul>
      );
    }

    if (showingRecent && recentNotes.length > 0) {
      return <ul>{recentNotes.map((note) => renderRow(note))}</ul>;
    }
    if (tab === "directory" && directory.rows.length > 0) {
      return (
        <ul>
          {directory.rows.map((row) =>
            renderRow(row.note, {
              depth: row.depth,
              expanded: row.expanded,
              canExpand: row.hasChildren,
            }),
          )}
        </ul>
      );
    }

    return (
      <MobileListState
        status="empty"
        icon={FileText}
        message={filters.hasFilters ? "未找到匹配结果" : "暂无笔记"}
      />
    );
  }

  if (list.mode === "selection") {
    const visibleSelected = visibleIds.filter((id) => selection.selectedIds.has(id)).length;
    const hiddenCount = selection.selectedIds.size - visibleSelected;
    return (
      <div className="flex min-h-full flex-col bg-surface">
        <MobileSelectionHeader
          selectedCount={selection.selectedNotes.length}
          onCancel={cancelSelection}
          selectAll={{
            checked: visibleIds.length > 0 && visibleSelected === visibleIds.length,
            onChange: (checked) => selection.toggleRange(checked, visibleIds),
          }}
        />
        {hiddenCount > 0 && (
          <p className="px-5 pt-2 text-xs text-text-muted">含 {hiddenCount} 篇未显示的笔记</p>
        )}
        <div className="px-3">{renderNotes()}</div>
        <MobileBatchActionBar>
          <Button
            className="h-11"
            icon={<FolderInput />}
            variant="outline"
            onClick={() => move.open(selection.selectedNotes)}
          >
            移动
          </Button>
          <Button
            className="h-11 text-[var(--danger-text)] hover:bg-[var(--danger-bg)]"
            icon={<Trash2 />}
            variant="ghost"
            onClick={() => actions.confirmRecycle(selection.selectedNotes, visibleIds)}
          >
            删除
          </Button>
        </MobileBatchActionBar>
      </div>
    );
  }

  if (list.mode === "search") {
    const hasResults =
      filterText.trim().length > 0 &&
      !directory.isError &&
      !directory.isLoading &&
      directory.rows.length > 0;
    return (
      <div className="min-h-full bg-surface pb-[env(safe-area-inset-bottom)]">
        <MobileSearchHeader
          label="搜索笔记"
          placeholder="搜索全部笔记"
          value={filterText}
          onChange={(value) => filters.update({ filterText: value })}
          onBack={() => {
            filters.update({ filterText: "" });
            if (routeState?.mobileReturnTo === routes.home) {
              void navigate(routes.home, { replace: true });
              return;
            }
            list.exitSearch();
          }}
        />
        <div className="px-3 py-2">
          {hasResults && (
            <p className="px-2 py-2 text-xs font-medium text-text-muted">
              搜索结果 · {directory.rows.length}
            </p>
          )}
          {renderNotes()}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-surface text-text-primary">
      <Header className="border-border-row bg-surface">
        <div className="flex h-full items-center gap-1">
          <h1 className="min-w-0 flex-1 truncate text-[20px] font-semibold leading-7">笔记</h1>
          {tagManager}
          <MobileHeaderActionButton label="搜索笔记" icon={Search} onClick={list.enterSearch} />
          <MobileNoteFilterSheet filters={filters} onFilterPublication={() => setTab("directory")} />
          <MobileHeaderActionButton
            label="新建笔记"
            icon={Plus}
            tone="primary"
            disabled={!actions.canCreate || actions.creating}
            aria-busy={actions.creating}
            onClick={() => void actions.createAndOpen()}
          />
        </div>
      </Header>

      <div className="px-3 pb-4 pt-2">
        <div className="mb-2 grid h-11 items-center">
          <div className="grid h-9 grid-cols-2 grid-rows-1 items-center rounded-control bg-bg-panel p-0.5">
            {(["recent", "directory"] as const).map((value) => (
              <button
                key={value}
                aria-pressed={tab === value}
                className="group grid h-11 items-center rounded-control text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring motion-safe:transition-transform motion-safe:active:scale-[var(--press-scale)]"
                onClick={() => setTab(value)}
                type="button"
              >
                <span
                  className={clsx(
                    "grid h-8 place-items-center rounded-compact transition-colors",
                    tab === value
                      ? "bg-surface font-medium text-text-primary shadow-[var(--shadow-xs)]"
                      : "font-normal text-text-muted group-hover:text-text-primary",
                  )}
                >
                  {value === "recent" ? "最近" : "目录"}
                </span>
              </button>
            ))}
          </div>
        </div>

        {renderNotes()}
      </div>
    </div>
  );
}
