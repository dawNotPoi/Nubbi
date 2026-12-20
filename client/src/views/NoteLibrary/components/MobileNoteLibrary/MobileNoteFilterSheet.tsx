import MobileFilterActions from "@/components/layout/mobile/MobileFilterActions";
import MobileHeaderActionButton from "@/components/layout/mobile/MobileHeaderActionButton";
import { useMobileFilterDraft } from "@/components/layout/mobile/useMobileFilterDraft";
import { NoteTag } from "@/components/note/NoteTag";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { NoteLibraryFilters } from "@/lib/note/library";
import clsx from "clsx";
import { Check, ListFilter } from "lucide-react";
import type { ReactElement } from "react";
import type { NoteLibraryFilterState } from "../../hooks/useNoteLibraryFilters";
import { PUBLISHED_OPTIONS, SORT_OPTIONS, STATUS_OPTIONS } from "../../model/filterOptions";

type FilterDraft = Omit<NoteLibraryFilters, "filterText">;

const DEFAULT_FILTERS: FilterDraft = {
  sortMode: "updated-desc",
  statusFilter: "all",
  publishedFilter: "all",
  tagsFilter: [],
};

/**
 * @param props 当前选中标记、可见名称和修改草稿的动作。
 * @returns 带有选中状态的筛选项。
 */
function ChoiceRow({
  checked,
  label,
  onClick,
}: {
  checked: boolean;
  label: string;
  onClick: () => void;
}): ReactElement {
  return (
    <button
      aria-pressed={checked}
      className="flex min-h-11 min-w-0 items-center justify-center gap-1 rounded-control border border-border-row px-2 text-sm text-text-muted transition-colors row-feedback aria-pressed:border-border-button aria-pressed:bg-bg-selected aria-pressed:font-medium aria-pressed:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      onClick={onClick}
      type="button"
    >
      {checked && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
      <span>{label}</span>
    </button>
  );
}

/**
 * @param props 笔记库已应用的条件、标签目录和筛选发布状态时切换到完整目录的入口。
 * @returns 手机筛选按钮和仅在应用时更新列表的抽屉。
 */
export function MobileNoteFilterSheet({
  filters,
  onFilterPublication,
}: {
  filters: NoteLibraryFilterState;
  onFilterPublication: () => void;
}): ReactElement {
  const { availableTags, values, update } = filters;
  const { sortMode, statusFilter, publishedFilter, tagsFilter } = values;
  const { open, draft, setDraft, onOpenChange, apply } = useMobileFilterDraft<FilterDraft>(
    { sortMode, statusFilter, publishedFilter, tagsFilter },
    (next) => {
      update(next);
      if (next.publishedFilter !== "all") onFilterPublication();
    },
  );
  const activeCount =
    Number(statusFilter !== "all") +
    Number(publishedFilter !== "all") +
    Number(tagsFilter.length > 0) +
    Number(sortMode !== "updated-desc");

  /**
   * @param tag 要加入或撤销的标签名称。
   * @returns 无返回值。
   */
  const toggleTag = (tag: string): void => {
    setDraft((current) => ({
      ...current,
      tagsFilter: current.tagsFilter.includes(tag)
        ? current.tagsFilter.filter((item) => item !== tag)
        : [...current.tagsFilter, tag],
    }));
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger
        render={
          <MobileHeaderActionButton label="筛选与排序" icon={ListFilter} badge={activeCount} />
        }
      />
      <SheetContent showClose className="max-h-[82dvh]">
        <SheetHeader>
          <SheetTitle>筛选与排序</SheetTitle>
        </SheetHeader>

        <div className="space-y-5 pb-3">
          <section>
            <h3 className="mb-2 text-xs font-medium text-text-muted">排序</h3>
            <div className="grid grid-cols-2 gap-2">
              {SORT_OPTIONS.map((option) => (
                <ChoiceRow
                  key={option.value}
                  checked={draft.sortMode === option.value}
                  label={option.label}
                  onClick={() => setDraft({ ...draft, sortMode: option.value })}
                />
              ))}
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-xs font-medium text-text-muted">状态</h3>
            <div className="grid grid-cols-2 gap-2">
              {STATUS_OPTIONS.map((option) => (
                <ChoiceRow
                  key={option.value}
                  checked={draft.statusFilter === option.value}
                  label={option.label}
                  onClick={() => setDraft({ ...draft, statusFilter: option.value })}
                />
              ))}
            </div>
          </section>

          <section>
            <h3 className="mb-2 text-xs font-medium text-text-muted">发布状态</h3>
            <div className="grid grid-cols-3 gap-2">
              {PUBLISHED_OPTIONS.map((option) => (
                <ChoiceRow
                  key={option.value}
                  checked={draft.publishedFilter === option.value}
                  label={option.value === "all" ? "全部" : option.label}
                  onClick={() => setDraft({ ...draft, publishedFilter: option.value })}
                />
              ))}
            </div>
          </section>

          {availableTags.length > 0 ? (
            <section>
              <h3 className="mb-2 px-2.5 text-[12px] font-medium text-text-muted">标签</h3>
              <div className="flex flex-wrap gap-2 px-2.5">
                {availableTags.map(({ tag, count }) => {
                  const selected = draft.tagsFilter.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={selected}
                      className="row-feedback inline-flex min-h-11 min-w-11 max-w-full items-center gap-1.5 rounded-compact px-1.5 aria-pressed:bg-bg-selected focus-visible:outline-2 focus-visible:outline-focus-ring"
                      onClick={() => toggleTag(tag)}
                    >
                      <NoteTag name={tag} />
                      <span className="shrink-0 text-xs tabular-nums text-text-muted">{count}</span>
                      <Check
                        aria-hidden="true"
                        className={clsx("size-3.5 shrink-0", !selected && "invisible")}
                      />
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>

        <MobileFilterActions onReset={() => setDraft(DEFAULT_FILTERS)} onApply={apply} />
      </SheetContent>
    </Sheet>
  );
}
