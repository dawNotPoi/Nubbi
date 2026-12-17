import { NoteTag } from "@/components/note/NoteTag";
import type { NoteStatus } from "@shared/contracts/note";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { NoteLibrarySortMode } from "@/lib/note/library";
import { Check } from "lucide-react";
import { useState, type ReactElement } from "react";
import clsx from "clsx";
import { PUBLISHED_OPTIONS, SORT_OPTIONS, STATUS_OPTIONS } from "../model/filterOptions";

type PublishedFilter = "all" | "published" | "unpublished";
type StatusFilter = "all" | NoteStatus;

type MobileNoteFilterSheetProps = {
  availableTags: { tag: string; count: number }[];
  open: boolean;
  publishedFilter: PublishedFilter;
  sortMode: NoteLibrarySortMode;
  statusFilter: StatusFilter;
  tagsFilter: string[];
  onOpenChange: (open: boolean) => void;
  onPublishedFilterChange: (value: PublishedFilter) => void;
  onSortModeChange: (value: NoteLibrarySortMode) => void;
  onStatusFilterChange: (value: StatusFilter) => void;
  onTagsFilterChange: (value: string[]) => void;
};

/**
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
 * @param props 面板数据及操作回调。
 * @returns 随面板挂载的筛选表单。
 */
export function MobileNoteFilterSheet(props: MobileNoteFilterSheetProps): ReactElement {
  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent showClose className="max-h-[82dvh]">
        <NoteFilterForm
          key={JSON.stringify([
            props.sortMode,
            props.statusFilter,
            props.publishedFilter,
            props.tagsFilter,
          ])}
          {...props}
        />
      </SheetContent>
    </Sheet>
  );
}

/**
 * @param props 当前面板的数据与操作。
 * @returns 本次打开期间的表单内容。
 */
function NoteFilterForm({
  availableTags,
  onOpenChange,
  onPublishedFilterChange,
  onSortModeChange,
  onStatusFilterChange,
  onTagsFilterChange,
  publishedFilter,
  sortMode,
  statusFilter,
  tagsFilter,
}: MobileNoteFilterSheetProps): ReactElement {
  const [draftSort, setDraftSort] = useState(sortMode);
  const [draftStatus, setDraftStatus] = useState<StatusFilter>(statusFilter);
  const [draftPublished, setDraftPublished] = useState<PublishedFilter>(publishedFilter);
  const [draftTags, setDraftTags] = useState<string[]>(tagsFilter);

  /** 确认时才将本次草稿应用到目录。 */
  const apply = (): void => {
    onSortModeChange(draftSort);
    onStatusFilterChange(draftStatus);
    onPublishedFilterChange(draftPublished);
    onTagsFilterChange(draftTags);
    onOpenChange(false);
  };

  /** 重置只改草稿，关闭面板仍可放弃修改。 */
  const reset = (): void => {
    setDraftSort("updated-desc");
    setDraftStatus("all");
    setDraftPublished("all");
    setDraftTags([]);
  };

  /** 在待应用的筛选条件里增减标签。 */
  const toggleTag = (tag: string): void => {
    setDraftTags((current) =>
      current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag],
    );
  };

  return (
    <>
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
                checked={draftSort === option.value}
                label={option.label}
                onClick={() => setDraftSort(option.value)}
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
                checked={draftStatus === option.value}
                label={option.label}
                onClick={() => setDraftStatus(option.value)}
              />
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-xs font-medium text-text-muted">发布</h3>
          <div className="grid grid-cols-3 gap-2">
            {PUBLISHED_OPTIONS.map((option) => (
              <ChoiceRow
                key={option.value}
                checked={draftPublished === option.value}
                label={option.value === "all" ? "全部" : option.label}
                onClick={() => setDraftPublished(option.value)}
              />
            ))}
          </div>
        </section>

        {availableTags.length > 0 ? (
          <section>
            <h3 className="mb-2 px-2.5 text-[12px] font-medium text-text-muted">标签</h3>
            <div className="flex flex-wrap gap-2 px-2.5">
              {availableTags.map(({ tag, count }) => {
                const selected = draftTags.includes(tag);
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

      <div className="sticky bottom-0 -mx-4 mt-2 flex gap-2 border-t border-border-row bg-surface px-4 pb-1 pt-3">
        <Button className="h-11 flex-1 rounded-control" variant="ghost" onClick={reset}>
          重置
        </Button>
        <Button className="h-11 flex-1 rounded-control" variant="primary" onClick={apply}>
          完成
        </Button>
      </div>
    </>
  );
}
