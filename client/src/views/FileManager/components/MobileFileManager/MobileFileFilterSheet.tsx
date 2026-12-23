import MobileFilterActions from "@/components/layout/mobile/MobileFilterActions";
import MobileHeaderActionButton from "@/components/layout/mobile/MobileHeaderActionButton";
import { useMobileFilterDraft } from "@/components/layout/mobile/useMobileFilterDraft";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetRow,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Check, ListFilter } from "lucide-react";
import type { ReactElement } from "react";
import type { FileFilters } from "../../hooks/useFileDirectory";
import { CATEGORY_OPTIONS, SORT_OPTIONS } from "../../model/file";

/**
 * @param props 选项名称、草稿选中状态和点按后的草稿修改动作。
 * @returns 整行可点的筛选选项。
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
    <SheetRow
      aria-pressed={checked}
      className="aria-pressed:bg-bg-selected [&>svg]:text-brand"
      onClick={onClick}
    >
      <span className="flex-1">{label}</span>
      {checked && <Check aria-hidden="true" />}
    </SheetRow>
  );
}

/**
 * 排序与类型共用一份草稿，只在应用时更新目录与持久化偏好。
 * @param props 文件控制器提供的筛选条件和提交动作。
 * @returns 工具栏入口及本次打开的筛选抽屉。
 */
export function MobileFileFilterSheet({ filters }: { filters: FileFilters }): ReactElement {
  const { category, sortMode, applyOptions } = filters;
  const activeCount = Number(category !== "all") + Number(sortMode !== "updated-desc");
  const { open, draft, onOpenChange, setDraft, apply } = useMobileFilterDraft(
    { category, sortMode },
    applyOptions,
  );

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
        <div className="space-y-5">
          <section>
            <h3 className="mb-1 px-2.5 text-xs font-medium text-text-muted">排序</h3>
            {SORT_OPTIONS.map((option) => (
              <ChoiceRow
                key={option.value}
                checked={draft.sortMode === option.value}
                label={option.label}
                onClick={() => setDraft({ ...draft, sortMode: option.value })}
              />
            ))}
          </section>
          <section>
            <h3 className="mb-1 px-2.5 text-xs font-medium text-text-muted">类型</h3>
            {CATEGORY_OPTIONS.map((option) => (
              <ChoiceRow
                key={option.value}
                checked={draft.category === option.value}
                label={option.label}
                onClick={() => setDraft({ ...draft, category: option.value })}
              />
            ))}
          </section>
        </div>
        <MobileFilterActions
          onReset={() => setDraft({ category: "all", sortMode: "updated-desc" })}
          onApply={apply}
        />
      </SheetContent>
    </Sheet>
  );
}
