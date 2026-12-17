import { searchNotes, type Note, type SearchNote } from "@/api/note";
import clsx from "clsx";
import { LoaderCircle, Search } from "lucide-react";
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
  emptyMessage = "暂无可选择的位置",
  maxTargets = DEFAULT_LIMIT,
  onCancel,
  onSelect,
  placeholder = "将页面移至...",
  recentLabel = "最近",
  searchLabel = "搜索结果",
  selectedId,
  targets,
}: NoteTargetPickerProps): ReactElement {
  const [searchValue, setSearchValue] = useState("");
  const [searchResults, setSearchResults] = useState<SearchNote[]>([]);
  const [isSearching, setIsSearching] = useState(false);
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
  const visibleEmptyMessage = query ? "没有匹配的页面" : emptyMessage;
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
          }
        })
        .catch(() => {
          if (!cancelled) {
            setSearchResults([]);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setIsSearching(false);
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
        <div
          className={clsx(
            "flex h-9 items-center gap-2 rounded-control border border-border-button bg-surface px-2.5",
            "focus-within:border-accent-border focus-within:shadow-focus-input",
          )}
        >
          <Search className="size-4 shrink-0 text-text-subtle" />
          <input
            autoFocus={autoFocus}
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-text-primary outline-none placeholder:text-text-placeholder"
            onChange={(event) => {
              const nextValue = event.target.value;
              setSearchValue(nextValue);
              if (query !== nextValue.trim()) {
                setSearchResults([]);
                setIsSearching(Boolean(nextValue.trim()));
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
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        <div className="px-1 pb-1.5 pt-3 text-xs text-text-muted">{sectionLabel}</div>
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
          <div className="flex h-32 items-center justify-center text-sm text-text-subtle">
            {visibleEmptyMessage}
          </div>
        )}
      </div>
    </div>
  );
}
