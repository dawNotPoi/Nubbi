import { NoteTag } from "@/components/note/NoteTag";
import type { NoteStatus } from "@/api/note";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { NoteLibrarySortMode } from "@/lib/note/library";
import { ArrowUpDown, Check, ChevronDown, Search, X } from "lucide-react";
import { useRef, type ReactElement } from "react";
import { NoteLibraryOptionMenu } from "./NoteLibraryOptionMenu";
import { PUBLISHED_OPTIONS, SORT_OPTIONS, STATUS_LABELS, STATUS_OPTIONS } from "../model/filterOptions";

/** 笔记库工具栏契约；保留原控制器及所有筛选参数。 */
type NoteLibraryToolbarProps = {
  availableTags: { tag: string; count: number }[];
  filterText: string;
  publishedFilter: "all" | "published" | "unpublished";
  sortMode: NoteLibrarySortMode;
  statusFilter: "all" | NoteStatus;
  tagsFilter: string[];
  onFilterTextChange: (value: string) => void;
  onPublishedFilterChange: (value: "all" | "published" | "unpublished") => void;
  onSortModeChange: (mode: NoteLibrarySortMode) => void;
  onStatusFilterChange: (value: "all" | NoteStatus) => void;
  onTagsFilterChange: (tags: string[]) => void;
};

/**
 * 搜索框常驻，窄桌面按工作区宽度将筛选菜单换行。
 * @param props 原笔记库控制器提供的状态及回调。
 * @returns 保留操作顺序和响应式行为的工具栏。
 */
export function NoteLibraryToolbar({
  availableTags, filterText, onFilterTextChange, onPublishedFilterChange,
  onSortModeChange, onStatusFilterChange, onTagsFilterChange,
  publishedFilter, sortMode, statusFilter, tagsFilter,
}: NoteLibraryToolbarProps): ReactElement {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="note-library__toolbar">
      <div className="note-library__search">
        <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 size-4 text-text-subtle" />
        <Input ref={inputRef} aria-label="搜索笔记" placeholder="搜索笔记" value={filterText}
          className="h-8 pl-9 pr-8" onChange={(event) => onFilterTextChange(event.target.value)} />
        {filterText && (
          <Button aria-label="清除搜索" className="absolute right-0.5" size="icon-xs" variant="ghost"
            onClick={() => { onFilterTextChange(""); inputRef.current?.focus(); }}>
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      <div className="note-library__filters">
        <NoteLibraryOptionMenu
          label="笔记状态"
          value={statusFilter}
          options={STATUS_OPTIONS}
          onValueChange={onStatusFilterChange}
          trigger={
            <Button variant="ghost" size="toolbar" data-filtered={statusFilter !== "all"} title="筛选笔记状态">
              {statusFilter === "all" ? "状态" : STATUS_LABELS[statusFilter]}
              <ChevronDown aria-hidden="true" />
            </Button>
          }
        />
        <NoteLibraryOptionMenu
          label="发布状态"
          value={publishedFilter}
          options={PUBLISHED_OPTIONS}
          onValueChange={onPublishedFilterChange}
          trigger={
            <Button variant="ghost" size="toolbar" data-filtered={publishedFilter !== "all"} title="筛选发布状态">
              {publishedFilter === "all" ? "发布状态" : publishedFilter === "published" ? "已发布" : "未发布"}
              <ChevronDown aria-hidden="true" />
            </Button>
          }
        />
        {availableTags.length > 0 ? (
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger render={
              <Button
                aria-label="标签筛选"
                data-filtered={tagsFilter.length > 0}
                size="toolbar"
                variant="ghost"
              />
            }>
              <span>{tagsFilter.length > 0 ? `标签 ${tagsFilter.length}` : "标签"}</span>
              <ChevronDown aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" aria-label="标签筛选">
              {availableTags.map(({ tag, count }) => {
                const selected = tagsFilter.includes(tag);
                return (
                  <DropdownMenuItem
                    key={tag}
                    closeOnClick={false}
                    onClick={() => onTagsFilterChange(
                      selected ? tagsFilter.filter((item) => item !== tag) : [...tagsFilter, tag],
                    )}
                  >
                    <span className="inline-flex size-4 items-center justify-center">
                      {selected ? <Check aria-hidden="true" className="size-3.5" /> : null}
                    </span>
                    <NoteTag name={tag} />
                    <span className="ml-auto shrink-0 text-xs tabular-nums text-text-muted">{count}</span>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
        <NoteLibraryOptionMenu
          label="排序"
          value={sortMode}
          options={SORT_OPTIONS}
          onValueChange={onSortModeChange}
          trigger={
            <Button variant="ghost" size="toolbar" title="笔记排序" data-filtered={sortMode !== "updated-desc"}>
              <ArrowUpDown aria-hidden="true" />
              {SORT_OPTIONS.find((option) => option.value === sortMode)?.label}
            </Button>
          }
        />
      </div>
    </div>
  );
}
