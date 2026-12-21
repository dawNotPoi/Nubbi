import { searchNotes, type Note, type SearchNote } from "@/api/note";
import clsx from "clsx";
import { Folder, LoaderCircle, Search } from "lucide-react";
import { useEffect, useMemo, useState, type ReactElement } from "react";
import {
  buildTargetChildrenByParentId,
  getTopLevelTargetNotes,
  type NoteTarget,
} from "@/lib/note/hierarchy";
import { NoteTargetPickerLoadingRows } from "./NoteTargetPickerLoadingRows";
import { NoteTargetPickerTree } from "./NoteTargetPickerTree";

const DEFAULT_LIMIT = 10;
const SEARCH_DELAY = 220;

/** 目标选择器的数据源、禁用范围及交互回调。 */
type NoteTargetPickerProps = {
  allNotes?: Note[];
  autoFocus?: boolean;
  blockedIds?: Set<string>;
  className?: string;
  disabled?: boolean;
  emptyMessage?: string;
  maxTargets?: number;
  onCancel?: () => void;
  onSelect: (note: Note) => void;
  onSelectRoot?: () => void;
  placeholder?: string;
  recentLabel?: string;
  searchLabel?: string;
  selectedId?: string | null;
  targets: Note[];
};

/**
 * @param props 允许的目录、最近使用项、搜索文案与选定目标的回调。
 * @returns 供移动与新建笔记共用的目标选择面板。
 */
export default function NoteTargetPicker({
  allNotes = [],
  autoFocus = false,
  blockedIds = new Set<string>(),
  className,
  disabled = false,
  emptyMessage = "暂无可选位置",
  maxTargets = DEFAULT_LIMIT,
  onCancel,
  onSelect,
  onSelectRoot,
  placeholder = "搜索笔记",
  recentLabel = "最近",
  searchLabel = "搜索结果",
  selectedId,
  targets,
}: NoteTargetPickerProps): ReactElement {
  const [searchValue, setSearchValue] = useState("");
  const [searchResults, setSearchResults] = useState<SearchNote[]>([]);
  const [searchStatus, setSearchStatus] = useState<"idle" | "loading" | "error">("idle");
  const isSearching = searchStatus === "loading";
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const query = searchValue.trim();

  const recentTargets = useMemo(
    () => targets.filter((note) => !blockedIds.has(note._id)).slice(0, maxTargets),
    [blockedIds, maxTargets, targets],
  );

  const resultTargets = useMemo(
    () => searchResults.filter((note) => !blockedIds.has(note._id)),
    [blockedIds, searchResults],
  );

  const sectionLabel = query ? searchLabel : recentLabel;
  const visibleEmptyMessage = query ? "未找到匹配结果" : emptyMessage;
  const visibleTargets: NoteTarget[] = query ? resultTargets : recentTargets;
  const hierarchyNotes = allNotes.length > 0 ? allNotes : targets;
  const childrenByParentId = useMemo(
    () => buildTargetChildrenByParentId(hierarchyNotes, blockedIds),
    [blockedIds, hierarchyNotes],
  );
  const topLevelTargets = useMemo(
    () => getTopLevelTargetNotes(visibleTargets, hierarchyNotes),
    [hierarchyNotes, visibleTargets],
  );

  useEffect(() => {
    if (!query) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchNotes(query)
        .then((matches) => {
          if (!cancelled) {
            setSearchResults(matches);
            setSearchStatus("idle");
          }
        })
        .catch(() => {
          if (!cancelled) {
            setSearchStatus("error");
          }
        });
    }, SEARCH_DELAY);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  /** 回车应选择第一条实际展示的结果，子笔记可能已被收在父级下。 */
  const selectFirstTarget = (): void => {
    const firstTarget = topLevelTargets[0];
    if (!firstTarget || isSearching || disabled) return;
    onSelect(firstTarget);
  };

  /** 仅改变目标面板内的展开记录，不影响外层笔记目录。 */
  const toggleExpanded = (noteId: string): void => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(noteId)) {
        next.delete(noteId);
      } else {
        next.add(noteId);
      }
      return next;
    });
  };

  return (
    <div className={clsx("flex flex-col overflow-hidden bg-surface text-text-primary", className)}>
      <div className="px-3 pb-2 pt-3">
        <label
          className={clsx(
            "flex h-9 items-center gap-2 rounded-control border border-border-button bg-surface px-2.5 max-md:h-auto",
            "focus-within:border-accent-border focus-within:shadow-focus-input",
          )}
        >
          <Search aria-hidden="true" className="size-4 shrink-0 text-text-subtle" />
          <input
            autoFocus={autoFocus}
            className="h-full min-w-0 flex-1 bg-transparent max-md:h-11 text-[15px] text-text-primary outline-none placeholder:text-text-placeholder"
            onChange={(event) => {
              const nextValue = event.target.value;
              setSearchValue(nextValue);
              if (query !== nextValue.trim()) {
                setSearchResults([]);
                setSearchStatus(nextValue.trim() ? "loading" : "idle");
              }
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                event.preventDefault();
                selectFirstTarget();
              }
              if (event.key === "Escape") {
                onCancel?.();
              }
            }}
            aria-label={placeholder}
            placeholder={placeholder}
            type="text"
            value={searchValue}
          />
          {isSearching || disabled ? (
            <LoaderCircle className="size-4 shrink-0 animate-spin text-text-subtle" />
          ) : null}
        </label>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {onSelectRoot && !query && (
          <button
            type="button"
            aria-pressed={!selectedId}
            className={clsx(
              "row-feedback flex min-h-9 w-full items-center gap-2 rounded-control px-2 text-left text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring max-md:min-h-11 pointer-coarse:min-h-11",
              !selectedId && "bg-control-focus",
            )}
            onClick={onSelectRoot}
          >
            <Folder aria-hidden="true" className="size-4 text-text-subtle" />
            我的笔记
          </button>
        )}
        {visibleTargets.length > 0 && (
          <div className="px-1 pb-1.5 pt-3 text-xs text-text-muted">{sectionLabel}</div>
        )}
        {isSearching ? (
          <NoteTargetPickerLoadingRows />
        ) : visibleTargets.length > 0 ? (
          <NoteTargetPickerTree
            childrenByParentId={childrenByParentId}
            disabled={disabled}
            expandedIds={expandedIds}
            notes={topLevelTargets}
            selectedId={selectedId}
            onSelect={onSelect}
            onToggle={toggleExpanded}
          />
        ) : (
          <div className="flex h-32 items-center justify-center text-sm text-text-subtle" role="status">
            {searchStatus === "error" ? "搜索失败" : visibleEmptyMessage}
          </div>
        )}
      </div>
    </div>
  );
}
