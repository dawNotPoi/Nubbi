import MobileFilterActions from "@/components/layout/mobile/MobileFilterActions";
import { useMobileFilterDraft } from "@/components/layout/mobile/useMobileFilterDraft";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetRow, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Check, ListFilter } from "lucide-react";
import type { ReactElement } from "react";
import type { TrashSourceFilter } from "../../model/trash";

const SOURCES = [
  { value: "all", label: "全部来源" },
  { value: "user", label: "我的笔记" },
  { value: "agent", label: "Agent 笔记" },
] as const satisfies ReadonlyArray<{ value: TrashSourceFilter; label: string }>;

/**
 * 搜索词与来源可以叠加，恢复默认来源时仍保留搜索词。
 * @param props 当前生效的来源、可用状态与应用动作。
 * @returns 回收站的来源筛选入口和抽屉。
 */
export default function MobileTrashFilterSheet({
  value,
  disabled,
  onApply,
}: {
  value: TrashSourceFilter;
  disabled: boolean;
  onApply: (value: TrashSourceFilter) => void;
}): ReactElement {
  const { open, draft, setDraft, onOpenChange, apply } = useMobileFilterDraft(value, onApply);
  const label = SOURCES.find((source) => source.value === value)?.label;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger
        render={
          <Button
            aria-label={`筛选来源：${label}`}
            className="h-11 px-2"
            disabled={disabled}
            icon={<ListFilter aria-hidden="true" />}
            variant="ghost"
          />
        }
      >
        {label}
      </SheetTrigger>
      <SheetContent showClose header={<SheetTitle>筛选来源</SheetTitle>}>
        {SOURCES.map((source) => (
          <SheetRow
            key={source.value}
            aria-pressed={draft === source.value}
            className="aria-pressed:bg-bg-selected [&>svg]:text-brand"
            onClick={() => setDraft(source.value)}
          >
            <span className="flex-1">{source.label}</span>
            {draft === source.value && <Check aria-hidden="true" />}
          </SheetRow>
        ))}
        <MobileFilterActions onReset={() => setDraft("all")} onApply={apply} />
      </SheetContent>
    </Sheet>
  );
}
