import type { ReactElement } from "react";
/**
 * 加载候选目录时保持选择区高度稳定。
 * @returns 候选笔记占位行。
 */
export function NoteTargetPickerLoadingRows(): ReactElement {
  return (
    <div className="space-y-1">
      {Array.from({ length: 6 }).map((_, index) => (
        <div className="flex h-9 animate-pulse items-center gap-2 rounded-control px-2" key={index}>
          <div className="size-4 rounded-compact bg-skeleton" />
          <div className="h-3 w-36 rounded-compact bg-skeleton" />
        </div>
      ))}
    </div>
  );
}
