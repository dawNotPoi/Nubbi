import { Upload } from "lucide-react";
import type { ReactElement } from "react";

/**
 * @returns 不占布局且不接管拖放事件的整卡投放提示。
 */
export default function HomeDropOverlay(): ReactElement {
  return (
    <span
      role="status"
      className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center gap-2 rounded-panel border-2 border-dashed border-focus-border bg-[var(--brand-soft)]/95 text-sm font-medium text-[var(--button-primary-outline-text)]"
    >
      <Upload aria-hidden="true" className="size-[18px]" />
      松手上传至「文件」
    </span>
  );
}
