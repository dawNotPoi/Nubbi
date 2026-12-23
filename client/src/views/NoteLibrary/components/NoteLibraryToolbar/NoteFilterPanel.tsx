import { NoteTag } from "@/components/note/NoteTag";
import { Button } from "@/components/ui/button";
import { Popover } from "@/components/ui/popover";
import { Check, ListFilter } from "lucide-react";
import type { ReactElement } from "react";
import type { NoteLibraryFilterState } from "../../hooks/useNoteLibraryFilters";
import { PUBLISHED_OPTIONS, STATUS_OPTIONS } from "../../model/filterOptions";

/**
 * 状态、发布与标签条件即时生效，重置时保留关键词与排序。
 * @param props 与工具栏筛选标签共用的查询条件和操作。
 * @returns 筛选按钮及其弹出面板。
 */
export function NoteFilterPanel({ filters }: { filters: NoteLibraryFilterState }): ReactElement {
  const { values, activeCount, availableTags, resetOptions, toggleTag, update } = filters;
  const { statusFilter, publishedFilter, tagsFilter } = values;

  return (
    <Popover
      ariaLabel="筛选笔记"
      className="note-filter"
      trigger={
        <Button
          variant="ghost"
          size="toolbar"
          data-filtered={activeCount > 0 || undefined}
          icon={<ListFilter aria-hidden="true" />}
        >
          筛选{activeCount > 0 && <span className="text-xs">{activeCount}</span>}
        </Button>
      }
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">筛选笔记</h2>
        <Button size="xs" variant="ghost" disabled={!activeCount} onClick={resetOptions}>
          重置
        </Button>
      </div>
      <FilterGroup
        label="状态"
        options={STATUS_OPTIONS}
        value={statusFilter}
        onChange={(statusFilter) => update({ statusFilter })}
      />
      <FilterGroup
        label="发布状态"
        options={PUBLISHED_OPTIONS}
        value={publishedFilter}
        onChange={(publishedFilter) => update({ publishedFilter })}
      />
      {availableTags.length > 0 && (
        <section>
          <h3>标签</h3>
          <div className="note-filter__tags">
            {availableTags.map(({ tag }) => {
              const active = tagsFilter.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleTag(tag)}
                >
                  <NoteTag name={tag} />
                  {active && <Check aria-hidden="true" className="size-3.5" />}
                </button>
              );
            })}
          </div>
        </section>
      )}
    </Popover>
  );
}

/** 以并列短选项呈现互斥条件，保留可见的选中状态。 */
function FilterGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { label: string; value: T }[];
  value: T;
  onChange: (next: T) => void;
}): ReactElement {
  return (
    <section>
      <h3>{label}</h3>
      <div className="note-filter__options" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.value === "all" ? "全部" : option.label}
          </button>
        ))}
      </div>
    </section>
  );
}
